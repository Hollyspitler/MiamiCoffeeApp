# 3. Architecture: static Netlify site + Netlify Functions

## Big picture

```
 Customer phone (PWA)                         Owner phone (same PWA, /console)
        │                                              │
        ▼                                              ▼
 ┌──────────────── Netlify CDN: static files from /public ────────────────┐
 │  index.html · app.js · styles.css · manifest.webmanifest · sw.js       │
 │  menu.json · hours.json · icons/                                       │
 └────────────────────────────────────────────────────────────────────────┘
        │ fetch /api/weather                           │ fetch /api/auth, /api/agents/*
        ▼                                              ▼
 ┌──────────────── Netlify Functions (Node, server side, hold secrets) ───┐
 │  weather.mts ──► Open-Meteo                                            │
 │  auth.mts    (owner sign-in, session cookie)                           │
 │  agents-list.mts   agents-chat.mts ──► Claude Messages API (streams)   │
 │  agents-approve.mts ──► GitHub REST API (commit to main)               │
 └────────────────────────────────────────────────────────────────────────┘
                                                       │ commit on main
                                                       ▼
                                  Netlify continuous deployment rebuilds and redeploys
```

**Principle:** the browser only ever gets static files and talks only to our own `/api/*` Functions. Every secret (Claude key, GitHub token, Open-Meteo key, session secret) lives in Netlify environment variables and is read only inside Functions.

No framework is needed. Plain HTML, CSS and ES modules keep the app fast and easy for agents to edit safely. Revisit this if the app grows a lot.

## Repository layout

```
/
├── public/                     # publish directory (served as-is)
│   ├── index.html              # home: drink pick, hours badge, menu, visit
│   ├── console/index.html      # Agent Console (owner only; data needs auth)
│   ├── app.js  console.js  styles.css  sw.js
│   ├── manifest.webmanifest
│   ├── menu.json  hours.json   # content agents may edit
│   └── icons/
├── netlify/functions/          # default functions directory
│   ├── weather.mts
│   ├── auth.mts
│   ├── agents-list.mts
│   ├── agents-chat.mts
│   ├── agents-approve.mts
│   └── _lib/                   # shared: session, signing, github, pickDrink, allowlist
├── .claude/agents/             # expert agents (Markdown + YAML frontmatter)
├── scripts/build-agents.mjs    # build step: .claude/agents/*.md → netlify/functions/_lib/agents.generated.js
├── tests/                      # unit + e2e (see doc 5)
├── docs/                       # these research docs
├── netlify.toml
└── package.json
```

Netlify recommends keeping the functions directory **outside** the publish directory so function source isn't served as static files. `netlify/functions` next to `public/` does that.

## netlify.toml

```toml
[build]
  command = "node scripts/build-agents.mjs"
  publish = "public"

[functions]
  directory = "netlify/functions"

# Security headers for every page
[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "geolocation=(), camera=(), microphone=()"

[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
```

`connect-src 'self'` works because the browser never calls Open-Meteo, Anthropic or GitHub directly. Functions do that.

**Important (Netlify docs, checked 2026-12-09):** custom headers in `netlify.toml` or `_headers` apply **only to static files Netlify serves**, not to Function responses. Every Function must set its own `Cache-Control` and `X-Content-Type-Options`, plus a CSP if it ever returns HTML. Netlify may also override a `Set-Cookie` set via headers config, so cookies are set from Functions.

## Functions

Use the modern syntax (default export taking a `Request`, returning a `Response`) and give each Function a clean path with `config.path`:

```ts
// netlify/functions/weather.mts
import type { Config } from "@netlify/functions";
import { pickDrink } from "./_lib/pickDrink.ts";

export default async (req: Request) => {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: "25.7617", longitude: "-80.1918",
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,is_day",
    daily: "temperature_2m_max,apparent_temperature_max,precipitation_probability_max,weather_code",
    timezone: "America/New_York", temperature_unit: "fahrenheit", forecast_days: "1",
  }).toString();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`open-meteo ${r.status}`);
    const w = await r.json();
    return Response.json({ weather: w.current, pick: pickDrink(w, new Date()) },
      { headers: { "Cache-Control": "public, max-age=900" } });
  } catch {
    return Response.json({ weather: null, pick: pickDrink(null, new Date()) },
      { headers: { "Cache-Control": "public, max-age=60" } });
  }
};

export const config: Config = { path: "/api/weather", method: "GET" };
```

| Path | Method | Auth | Purpose |
|---|---|---|---|
| `/api/weather` | GET | none | Weather + computed drink pick, cached 15 min |
| `/api/auth/login` | POST | passphrase | Owner sign-in → session cookie |
| `/api/auth/logout` | POST | session | Clear cookie |
| `/api/agents` | GET | session | List agents (name, description, model) |
| `/api/agents/chat` | POST | session | Stream a reply from one agent. May include a signed proposal |
| `/api/agents/approve` | POST | session | Verify a signed proposal and commit it to `main` |

Details of the agent endpoints are in doc 4.

## Limits that shape the design (Netlify)

| Limit | Value | Configurable? | Impact |
|---|---|---|---|
| Synchronous function run time | 60 s | No | Chat must stream. Cap `max_tokens` |
| Streaming function run time | 60 s | No | Same 60 s cap even when streaming |
| Streamed response size | 20 MB | No | Plenty for chat |
| Buffered request/response | 6 MB (binary ≈ 4.5 MB after Base64) | No | Proposals must stay small. Text files only |
| Background function run time | 15 min | No | Not needed for v1 |
| Scheduled function run time | 30 s | No | Optional: pre-warm weather every 15 min |
| Memory | 1024 MB default | Pro/Enterprise only | Fine |
| Node runtime | Matches build Node version if it's a valid AWS Lambda runtime, otherwise Node 24 | `AWS_LAMBDA_JS_RUNTIME` env var (not in netlify.toml) | Pin Node in `package.json` `engines` |

## Environment variables

| Variable | Used by | Secret? |
|---|---|---|
| `ANTHROPIC_API_KEY` | agents-chat | Yes |
| `GITHUB_TOKEN` | agents-approve (and agents-list if reading live) | Yes |
| `GITHUB_REPO` | agents-approve, e.g. `Hollyspitler/MiamiCoffeeApp` | No |
| `SESSION_SECRET` | auth, signing proposals (32+ random bytes) | Yes |
| `OWNER_PASSPHRASE_HASH` | auth (scrypt/argon2 hash, never the plain passphrase) | Yes |
| `OPEN_METEO_API_KEY` | weather (commercial plan) | Yes |
| `CLAUDE_MODEL` | agents-chat default, e.g. `claude-sonnet-5-5` | No |

From Netlify's docs:

- Scopes are Builds, Functions, Runtime, Post processing. **Choosing scopes needs a Pro or Enterprise plan.**
- **Decision D2 (2026-12-09): we stay on the Free plan.** So every variable applies to all scopes, including the build. That's acceptable because:
  - the build runs only `scripts/build-agents.mjs`, our own code, which agents can't edit (doc 4 allowlist),
  - the static files never contain env values, because nothing injects them,
  - the build script must never print `process.env`.
  - Revisit if the build gains third-party plugins or the site moves to Pro, then limit secrets to **Functions**.
- Set different values per deploy context (the env-variable page doesn't tie this to a plan). **`GITHUB_TOKEN` is set for Production only, never for Deploy Previews or Branch deploys**, so only production can commit.
- If the plan offers it, mark secrets **Contains secret values** (Secrets Controller). Netlify's pages don't say which plans include it. Secret values must be set for explicit deploy contexts and scopes, and can't use the Post processing scope. If it isn't available on Free, the values stay as normal variables, so limit who has access to the Netlify team.
- Values set in `netlify.toml` override the UI, so **never put secrets in `netlify.toml`** (it's committed, and the repo is public).
- Keys up to 255 characters, values up to 5,000. Values used by Functions must also fit AWS Lambda's environment limits.
- Functions read them with `process.env.NAME` (as in Netlify's own examples).
- After changing a variable, trigger a new deploy so Functions pick it up.

## Deploys

- Connect the GitHub repo in Netlify with `main` as the production branch. Netlify then builds and deploys on every push, which is how **Approve → commit → redeploy** works with no extra wiring.
- A **build hook** (a secret URL you POST to) can trigger a rebuild without a commit. That's useful if content later moves out of the repo. Treat the URL as a secret.
- Local dev: `netlify dev` serves `public/` and runs the Functions together. For a quick manual deploy, use `netlify deploy --prod`.

## Sources

- Netlify Functions overview: https://docs.netlify.com/build/functions/overview/
- Netlify Functions configuration (limits, directory, runtime): https://docs.netlify.com/build/functions/configuration/
- Netlify Functions API (streaming limits, `process.env`): https://docs.netlify.com/build/functions/api/
- Netlify environment variables: https://docs.netlify.com/build/environment-variables/overview/
- Netlify create deploys (continuous deployment, CLI): https://docs.netlify.com/deploy/create-deploys/
- Netlify build hooks: https://docs.netlify.com/build/configure-builds/build-hooks/
- Open-Meteo docs: https://open-meteo.com/en/docs
