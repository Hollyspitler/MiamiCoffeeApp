# 3. Architecture: static Netlify site + Netlify Functions

## Big picture

```
 Customer phone (PWA)                              Staff / owner phone (same PWA, /console)
        │ static files + /data/menu.json                     │
        ▼                                                    ▼
 ┌──────────── Netlify CDN (built from main) ──────────────────────────────────────┐
 │ index.html · app.js · styles.css · sw.js · manifest · /data/menu.json            │
 │ /images/menu/*  →  /.netlify/images?url=…&w=…   (Image CDN: resize, webp/avif)   │
 └─────────────────────────────────────────────────────────────────────────────────┘
        │ GET /api/availability                              │ /api/staff/*, /api/agents/*
        ▼                                                    ▼
 ┌──────────── Netlify Functions (server side; secrets live here) ─────────────────┐
 │ availability.mts   ◄──► Netlify Blobs "availability"  (sold-out today)           │
 │ staff-auth.mts     (staff password / owner passphrase → session cookie)          │
 │ agents-list.mts · agents-chat.mts ──► Claude Messages API (stream)               │
 │ agents-job.mts (background, 15 min) ──► Claude ──► Blobs "jobs"                  │
 │ nutrition-estimate.mts ──► USDA FoodData Central (cache in Blobs "fdc")          │
 │ agents-approve.mts ──► GitHub REST (one commit on main)                          │
 └─────────────────────────────────────────────────────────────────────────────────┘
                                                             │ push to main
                                                             ▼
                                          Netlify continuous deployment: build → deploy
```

**Invariants:** static files + Functions, **no other servers**. Netlify Blobs is the only storage, and only for fast-changing operational state (sold-out flags, job results, USDA cache), never for the menu itself. The browser talks only to our origin. Secrets live only in environment variables read by Functions.

## Repository layout

```
data/menu.json            # single source of truth (schema-validated)
data/menu.schema.json     # JSON Schema 2020-12 (from docs/samples)
public/                   # publish dir: index.html, app.js, styles.css, sw.js, manifest, icons/
public/images/menu/       # original menu photos (served via Image CDN)
public/console/           # staff Agent Console (UI only; data via authenticated APIs)
netlify/functions/        # the Functions above + _lib/ (session, sign, allowlist, github, claude, fdc, schema)
scripts/build.mjs         # validate menu → copy to public/data → write sw cache name → agent list
.claude/agents, .claude/skills, knowledge/   # the expert team
docs/                     # these docs
netlify.toml
```

## How a menu change flows

1. **Change `data/menu.json`**: by hand in Claude Code, or through an approved Agent Console proposal (doc 04).
2. **Commit to `main`** (D1). Netlify continuous deployment starts a build on every push.
3. **Build (`node scripts/build.mjs`)**:
   1. Validate `data/menu.json` against `data/menu.schema.json` with Ajv, plus the semantic checks (unique ids, references, FDA calorie rounding). **Any error fails the build, and the live site stays on the last good deploy.**
   2. Copy it to `public/data/menu.json`.
   3. Write `menuVersion` + commit SHA into `public/sw.js` as the cache name (doc 02).
   4. Generate the agent list for the console from `.claude/agents/**` (name, model, personality, never prompts).
4. **Deploy:** atomic. Old and new versions never mix. Roll back with "Publish deploy" on the previous build.
5. **Customers' phones:** stale-while-revalidate shows the new menu on the next open, and the new service worker offers "Menu updated — tap to refresh".

## Images

- Originals live in `public/images/menu/` (large JPEG/PNG, e.g. 1600 px). The app requests them through **Netlify Image CDN**:
  `/.netlify/images?url=/images/menu/cold-brew.jpg&w=600&h=600&fit=cover`. Leave out `fm` and the CDN **negotiates WebP or AVIF** from the browser's `Accept` header.
- Use `srcset` with 2–3 widths (e.g. 300/600/900) plus `sizes`, `width`/`height` attributes and `loading="lazy"` below the fold.
- Each transformation is cached at the edge. With atomic deploys, a changed source image is re-transformed on the next request.
- Pretty URLs via a rewrite: `/img/menu/* → /.netlify/images?url=/images/menu/:splat&w=600 200`.
- The Image CDN docs don't say which plans include it or how it's metered. **Check before launch** on the Free plan (D2). Fallback: pre-resize in the build into WebP/AVIF.

## "Sold out today" without a redeploy (Netlify Blobs)

A redeploy per sold-out pastry is too slow and burns build minutes, so availability is **runtime state**:

- **Store:** `getStore({ name: "availability", consistency: "strong" })`, one JSON value per shop day: key `2026-12-09` → `{ "guava-pastelito": { "soldOut": true, "by": "staff", "at": "…" } }`. Keyed by the shop's local date (`America/New_York`), so tomorrow starts fresh automatically.
- **Read:** `GET /api/availability` → today's map, with `Cache-Control: public, max-age=30` set by the Function itself (Netlify custom headers don't apply to Function responses). The app merges it over `availability.status` from `menu.json`.
- **Write:** `POST /api/availability` from the staff console, staff session required. Body `{ itemId, soldOut }`. It's **operational state, not a code change**, so no owner approval is needed. Each change is logged with `by` and `at`.
- **Consistency:** Blobs default to *eventual* consistency (updates reach every edge within 60 s). Use **strong** consistency on this store so a staff toggle shows on the next read (reads are a little slower). Last write wins, which is fine for a toggle. Use `onlyIfMatch` with the ETag if two staff could race.
- Blobs persist across deploys (site-wide store). Limits: key ≤ 600 bytes, store name ≤ 64 bytes, object ≤ 5 GB. The docs page doesn't state plan availability or pricing. **Confirm on Free before relying on it.**

## Functions and limits (Netlify)

| Function | Path | Notes |
|---|---|---|
| availability | `GET/POST /api/availability` | Blobs. POST needs a staff session |
| staff-auth | `POST /api/staff/login`, `/logout` | Staff password → `staff` session. Owner passphrase → `owner` session. **Rate-limited** |
| agents-list | `GET /api/agents` | Staff session. Name, model, personality |
| agents-chat | `POST /api/agents/chat` | Staff session. Streams. **≤ 60 s**. **Rate-limited** |
| agents-job | `POST /api/agents/jobs` (background) + `GET /api/agents/jobs/:id` | Long agent work, **≤ 15 min**. Result written to Blobs, client polls |
| nutrition-estimate | `POST /api/nutrition/estimate` | Staff session. USDA FDC lookups, results returned as a proposal |
| agents-approve | `POST /api/agents/approve` | **Owner passphrase** step-up. Validates, then commits to `main` |

| Limit | Value |
|---|---|
| Synchronous and streaming run time | **60 s**, not configurable (streamed response ≤ 20 MB) |
| Background run time | **15 min**. Available on credit-based Free/Personal/Pro and Enterprise. Responds 202 immediately, retries after 1 then 2 min on error, no streaming |
| Buffered payload | 6 MB (binary ≈ 4.5 MB after Base64) |
| Background payload | 256 KB, so pass ids, not files |
| Memory | 1024 MB (can't be changed on Free) |
| Code-based **rate limits** | `config.rateLimit` (window ≤ 180 s, per IP + domain). **Free plan: 2 rules per project.** We use them on `/api/staff/login` and `/api/agents/chat`. Over the limit → 429. Enforcement can lag up to ~10 s |
| Custom headers | Apply to static files only. **Every Function sets its own** `Cache-Control` / `X-Content-Type-Options` |

## Environment variables (Free plan, D2)

| Variable | Used by | Contexts |
|---|---|---|
| `ANTHROPIC_API_KEY` | agents-chat, agents-job | Production (+ local test key) |
| `GITHUB_TOKEN`, `GITHUB_REPO` | agents-approve | **Production only** |
| `USDA_FDC_API_KEY` | nutrition-estimate | Production (+ local `DEMO_KEY`) |
| `SESSION_SECRET` | sessions, proposal signing | Production |
| `STAFF_PASSWORD_HASH` | staff-auth | Production |
| `OWNER_PASSPHRASE_HASH` | staff-auth, agents-approve | Production |
| `CLAUDE_MODEL` | default model | All |

Scopes can't be restricted on Free, so the build sees these too. `scripts/build.mjs` must never print `process.env`. Never put secrets in `netlify.toml` (public repo). Mark "Contains secret values" if the plan offers it. Redeploy after changing a variable.

## netlify.toml (sketch)

```toml
[build]
  command = "node scripts/build.mjs"
  publish = "public"
[functions]
  directory = "netlify/functions"
[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
[[headers]]
  for = "/data/menu.json"
  [headers.values]
    Cache-Control = "public, max-age=0, must-revalidate"
```

## Sources

- Netlify Functions: get started https://docs.netlify.com/build/functions/get-started/ · API https://docs.netlify.com/build/functions/api/ · configuration/limits https://docs.netlify.com/build/functions/configuration/
- Netlify Background Functions: https://docs.netlify.com/build/functions/background-functions/
- Netlify Blobs: https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- Netlify Image CDN: https://docs.netlify.com/build/image-cdn/overview/
- Netlify rate limiting: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/
- Netlify custom headers: https://docs.netlify.com/manage/routing/headers/
- Netlify environment variables: https://docs.netlify.com/build/environment-variables/overview/ · Secrets Controller: https://docs.netlify.com/build/environment-variables/secrets-controller/
- Netlify deploys: https://docs.netlify.com/deploy/create-deploys/
- USDA FDC API guide: https://fdc.nal.usda.gov/api-guide
