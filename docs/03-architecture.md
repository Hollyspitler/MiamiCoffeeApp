# 3. Architecture: static Netlify site + Netlify Functions

## Big picture

```
 Customer phone (PWA)                              Owner phone/laptop (same PWA, /console/)
        │ static files + /data/menu.json                     │  ① sign in (email+password or Google)
        │ (never signs in)                                   ├──────────────────────────────────────┐
        ▼                                                    ▼                                      ▼
 ┌──────────── Netlify CDN (built from main) ─────────────────────────────────┐   ┌──── Supabase (managed) ────┐
 │ index.html · app.js · styles.css · sw.js · manifest · /data/menu.json       │   │ Auth: /auth/v1/*  (tokens, │
 │ /console/* · /vendor/supabase-js.mjs (pinned, built at build time)          │   │   Google OAuth, emails)    │
 │ /images/menu/*  →  /.netlify/images?url=…&w=…   (Image CDN)                 │   │ Postgres: public.profiles  │
 └─────────────────────────────────────────────────────────────────────────────┘   │   (role, RLS own row only) │
        │ GET /api/availability (public)                     │ /api/* with             └────────────▲───────────────┘
        │                                                    │ Authorization: Bearer <access token>  │
        ▼                                                    ▼                                      │ ② verify token (JWKS)
 ┌──────────── Netlify Functions (server side; secrets live here) ────────────────┐                  │ ③ read own role (RLS,
 │ requireSuperAdmin(req) on every console call ───────────────────────────────────┼──────────────────┘   user's own token)
 │ availability.mjs   ◄──► Netlify Blobs "availability"  (sold-out today)          │
 │ me.mjs (who am I + role)                                                         │
 │ agents-list · agents-chat ──► Claude Messages API (stream)                       │
 │ agents-jobs (background, 15 min) ──► Claude ──► Blobs "jobs"                     │
 │ nutrition-estimate ──► USDA FoodData Central (cache in Blobs "fdc")              │
 │ agents-approve (+ aal2 step-up, D11) ──► GitHub REST (one commit on main)        │
 └──────────────────────────────────────────────────────────────────────────────────┘
                                                             │ push to main
                                                             ▼
                                          Netlify continuous deployment: build → deploy
```

**Invariants:** static files + Functions, **no other servers we run**. Netlify Blobs is the only app storage, and only for fast-changing operational state (sold-out flags, job results, USDA cache), never for the menu itself. Secrets live only in environment variables read by Functions.

- **Supabase Auth is a managed external service**, like the Claude, GitHub and USDA APIs: we deploy and operate nothing there except configuration and one table. Its Postgres holds **auth data only** (`auth.users` and our `public.profiles` with the role). That is the one recorded exception to "no database" ([ADR 0008](decisions/0008-supabase-auth-for-the-console.md)); the menu never goes there.
- The browser talks to **our origin, plus the Supabase project origin from the console only**. The customer menu never loads supabase-js and never calls Supabase.
- No Supabase secret key exists anywhere (D10).

## Repository layout

```
data/menu.json            # single source of truth (schema-validated)
data/menu.schema.json     # JSON Schema 2020-12 (from docs/samples)
public/                   # publish dir: index.html, app.js, styles.css, sw.js, manifest, icons/
public/images/menu/       # original menu photos (served via Image CDN)
public/console/           # Agent Console (UI only; data via authenticated APIs) + console/config.js (public Supabase URL + publishable key, written by the build)
public/vendor/            # supabase-js, a pinned single-file ESM build written by the build (not committed)
netlify/functions/        # the Functions above + _lib/ (auth = requireSuperAdmin, proposal signing, allowlist, github, claude, fdc, schema)
supabase/migrations/      # profiles table, trigger, RLS (SQL, applied by the owner in the Supabase dashboard)
scripts/build.mjs         # validate menu → copy to public/data → write sw cache name → agent list → vendor supabase-js → console config
.claude/agents, .claude/skills, knowledge/   # the expert team
docs/                     # these docs
netlify.toml
```

## Supabase Auth for the Agent Console (D8–D11)

Only the console at `/console/` uses auth. Customers never sign in, and the menu and `GET /api/availability` stay public. Decisions: [0008](decisions/0008-supabase-auth-for-the-console.md) (Supabase Auth), [0009](decisions/0009-roles-in-profiles-table.md) (roles), [0010](decisions/0010-publishable-key-only-per-request-checks.md) (keys and per-request checks), [0011](decisions/0011-step-up-at-approve-mfa.md) (step-up, proposed). Nothing is built yet: [build-plan.md](build-plan.md).

### Who does what

| Part | Where it runs | Holds |
|---|---|---|
| Supabase Auth | Supabase (managed) | Accounts, password hashes, Google link, sessions, confirmation and reset emails (custom SMTP) |
| `public.profiles` | Supabase Postgres | `role` (`user` or `super_admin`), `display_name`. RLS: read own row only |
| supabase-js in the console | Browser | The session (access + refresh token) in `localStorage`; refreshes it |
| `requireSuperAdmin(req)` | Every console Netlify Function | Verifies the token and reads the role on every request |

### supabase-js in the browser (no bundler)

- The build bundles a **pinned** `@supabase/supabase-js` v2 (exact version in `package.json`, lockfile committed) into one ESM file, `public/vendor/supabase-js.mjs`, with esbuild. The npm ESM entry imports other `@supabase/*` packages by bare name, so a browser can't load it as is.
- Supabase's install docs show a CDN `<script>` from jsDelivr or unpkg (https://supabase.com/docs/reference/javascript/introduction, accessed 2026-12-09). **We don't load from a CDN at runtime**: it would add a third-party host to `script-src` and an unpinned supply-chain risk.
- The build also writes `public/console/config.js` with `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Both are public values; the publishable key is "safe to expose online" (https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09).
- Client options (console only):

```js
import { createClient } from "/vendor/supabase-js.mjs";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "/console/config.js";
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
});
```

`flowType: "pkce"` must be set explicitly: client-only code defaults to the implicit flow (https://supabase.com/docs/guides/auth/passwords, accessed 2026-12-09).

### Sign-in flows

All auth calls go **browser → Supabase directly**, never through our Functions. Supabase rate-limits auth per IP, and IP forwarding through a proxy would need a secret key (https://supabase.com/docs/guides/auth/rate-limits, accessed 2026-12-09).

**Email + password**

1. **Sign up:** `supabase.auth.signUp({ email, password, options: { emailRedirectTo: "<site>/console/" } })`. "Confirm email" is on, so there is no session yet; the console says "Check your email". The `profiles` trigger creates the row with role `user`.
2. **Confirm:** the email link opens `/console/?token_hash=…&type=email`. The console calls `supabase.auth.verifyOtp({ token_hash, type })` and gets a session. We use the documented `token_hash` template instead of the `?code=` link, because a PKCE code only works in the same browser that started the flow and lasts 5 minutes (https://supabase.com/docs/guides/auth/sessions/pkce-flow, https://supabase.com/docs/guides/auth/passwords, accessed 2026-12-09). Owners often open email on another device.
3. **Log in:** `signInWithPassword({ email, password })`. The error doesn't say whether the account exists.
4. **Log out:** `signOut({ scope: "local" })`. The default scope is `global`, which signs out every device (https://supabase.com/docs/reference/javascript/auth-signout, accessed 2026-12-09).

**Forgot password**

1. `/console/` "Forgot password?" → `resetPasswordForEmail(email, { redirectTo: "<site>/console/reset/" })`. It never reveals whether the account exists.
2. The email link opens `/console/reset/?token_hash=…&type=recovery` → `verifyOtp({ token_hash, type: "recovery" })` → a recovery session (`PASSWORD_RECOVERY` event).
3. The page asks for the new password twice → `updateUser({ password })` → back to `/console/`.

Email links expire after 24 hours by default. The built-in email sender is test-only (2 emails per hour, team addresses only), so **custom SMTP is required before launch** (https://supabase.com/docs/guides/auth/auth-smtp, accessed 2026-12-09).

**Continue with Google (PKCE)**

```mermaid
sequenceDiagram
  participant B as Browser /console/
  participant S as Supabase Auth (<project>.supabase.co)
  participant G as Google
  B->>B: signInWithOAuth({ provider: 'google', options: { redirectTo: '<site>/console/' } })<br/>stores PKCE code verifier in localStorage
  B->>S: GET /auth/v1/authorize?provider=google&code_challenge=…
  S->>G: redirect to Google consent screen
  G->>S: redirect to https://<project>.supabase.co/auth/v1/callback?code=…
  S->>B: redirect to <site>/console/?code=…
  B->>S: POST /auth/v1/token?grant_type=pkce (code + verifier), done by detectSessionInUrl
  S->>B: access token (JWT, ~1 h) + refresh token
  B->>B: GET /api/me with Bearer token → console or "no access"
```

- Google Cloud OAuth client (type **Web application**): **Authorized JavaScript origins** = our production origin; **Authorized redirect URIs** = `https://<project>.supabase.co/auth/v1/callback` (https://supabase.com/docs/guides/auth/social-sign-in/auth-google, accessed 2026-12-09). The client ID and client secret go into the Supabase dashboard's Google provider page, **not** into our env vars or repo.
- Supabase **Site URL** = the production origin. **Redirect URLs** allow list = exactly `<site>/console/` and `<site>/console/reset/`. Deploy previews only if wanted, with the documented `https://**--<site>.netlify.app/**` pattern; for production Supabase recommends exact URLs (https://supabase.com/docs/guides/auth/redirect-urls, accessed 2026-12-09). On failure the user still lands on `/console/` with `error_code` / `error_description` in the URL fragment; the console shows a plain message.

### Session in the browser

- supabase-js keeps the session in `localStorage` and refreshes the access token before it expires (default expiry 1 hour; refresh pauses while the tab is hidden) (https://supabase.com/docs/guides/auth/sessions, accessed 2026-12-09). HttpOnly cookies are only practical for server-rendered apps (same page), so XSS would expose tokens: keep `script-src 'self'`, no inline script, no third-party script in the console.
- The console never decides access from its own state. It always asks `/api/me` and every Function checks again.
- Safari may delete script-written storage after 7 days without interaction (doc 02), which just means signing in again.

### Calling our Functions

Every console request sends the current access token:

```js
async function api(path, init = {}) {
  const { data: { session } } = await supabase.auth.getSession();  // fresh token from supabase-js
  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
  return fetch(path, { ...init, headers, credentials: "same-origin", cache: "no-store" });
}
```

Chat streaming uses `fetch` + a stream reader (not `EventSource`, which can't send headers). There are no auth cookies any more, so the old `SameSite` defence is gone: the same-origin `Origin` check on every non-GET request stays mandatory.

### The per-request check (`requireSuperAdmin(req)`)

One helper in `netlify/functions/_lib/auth.mjs`, called first in every console Function (D10):

1. **Origin:** for non-GET, `Origin` must equal our origin → else **403 `cross_origin`**.
2. **Token:** `Authorization: Bearer <jwt>` → missing or malformed → **401 `auth_required`**.
3. **Verify:** `supabase.auth.getClaims(jwt)` on a fresh per-request client (`persistSession: false, autoRefreshToken: false, detectSessionInUrl: false`). With **asymmetric signing keys** it verifies locally with WebCrypto against `https://<project>.supabase.co/auth/v1/.well-known/jwks.json` (cached; each new function instance fetches it again). With the legacy **symmetric (HS256)** key it "always sends a request similar to `getUser()`" to Supabase Auth (https://supabase.com/docs/reference/javascript/auth-getclaims, accessed 2026-12-09), and the JWKS endpoint returns no keys (https://supabase.com/docs/guides/auth/signing-keys, accessed 2026-12-09). **So the project must use ES256 signing keys** (build-plan phase 0). Also require `iss = <SUPABASE_URL>/auth/v1`, `aud = authenticated`, `role = authenticated`, `is_anonymous = false`, `exp` in the future (claims: https://supabase.com/docs/guides/auth/jwt-fields, accessed 2026-12-09). Fail → **401 `auth_required`**.
4. **Role:** a plain `fetch` to `GET <SUPABASE_URL>/rest/v1/profiles?id=eq.<sub>&select=role` with headers `apikey: <SUPABASE_PUBLISHABLE_KEY>` and `Authorization: Bearer <the user's token>`. The publishable key goes in `apikey`, never in `Authorization` (https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09). With the user's token the request runs as `authenticated`, so RLS returns only their row. No row or role ≠ `super_admin` → **403 `not_super_admin`**. (`GET /api/me` stops after this read and returns the role instead of refusing.)
5. **Supabase unreachable or project paused** → **503 `auth_unavailable`**. Never fail open.
6. **Approve only (D11, proposed):** `aal` claim must be `aal2` → else **403 `mfa_required`**.

Why a plain `fetch` for the role: a supabase-js client with a custom `global.headers.Authorization` is "no longer recommended" (https://supabase.com/docs/guides/auth/jwts, accessed 2026-12-09). `@supabase/server` (`verifyAuth` + `createContextClient`, Node 22) is the official stateless option, but its env setup outside Supabase's runtime is unconfirmed (https://supabase.com/docs/reference/server/introduction, accessed 2026-12-09), so it is a later option (build-plan phase 2 spike). Either way, the check and the error contract above don't change.

**Background job:** `agents-jobs` answers 202 before its code runs, so it can't return 401/403. It runs the same check first and, on failure, writes `{ "status": "unauthorized" }` to its job record in Blobs and stops; `GET /api/agents/jobs/:id` (itself checked) shows that to the console. Netlify retries a failed background run after 1 and 2 minutes with the same request, well inside the token's 1-hour life.

The helper returns `{ userId, email, role, aal }`. Functions log only the user id and the verdict, never the token.

Known limit: signing out doesn't revoke an access token that was already issued; it works until `exp` (https://supabase.com/docs/guides/auth/sessions, accessed 2026-12-09). Mitigations: the role is read on every request (a demotion is instant), the expiry stays at 1 hour, and Approve needs `aal2`. An extra `session_id` check for Approve is an option for security-engineer.

### Data model: `profiles`

```
auth.users (Supabase)  1 ──── 1  public.profiles
                                  id            uuid  PK, references auth.users(id) on delete cascade
                                  role          text  not null default 'user', check in ('user','super_admin')
                                  display_name  text
                                  created_at    timestamptz not null default now()
```

- Created by a `security definer` trigger (`set search_path = ''`) after insert on `auth.users`, always with role `user`. A failing trigger blocks every sign-up, so it is tested (https://supabase.com/docs/guides/auth/managing-user-data, accessed 2026-12-09).
- Privileges: on existing projects a new `public` table grants everything to `anon`, `authenticated` and `service_role` (https://supabase.com/docs/guides/database/postgres/row-level-security, accessed 2026-12-09). So: `revoke all on public.profiles from anon, authenticated;` then `grant select on public.profiles to authenticated;`. A column-level revoke does nothing while a table-level grant exists (https://www.postgresql.org/docs/current/sql-revoke.html, accessed 2026-12-09), so we never rely on one. If `display_name` ever becomes editable, grant `update (display_name)` only.
- RLS on, with one policy: `authenticated` may `SELECT` only `(select auth.uid()) = id`. No INSERT, UPDATE or DELETE policies.
- A `BEFORE UPDATE` guard trigger refuses any change to `role` unless it comes from the owner's SQL editor (defence in depth).
- Any helper that needs the role inside a policy is a `security definer` function in a non-exposed `private` schema, never in `public`.
- Never authorize on `user_metadata`: any signed-in user can change it (managing-user-data page).
- Only the owner changes a role, in the Supabase SQL editor. Tested SQL: `knowledge/supabase-auth-engineer/examples/profiles.sql`.

### API contract changes

| Change | Contract |
|---|---|
| Every console endpoint | Request header `Authorization: Bearer <Supabase access token>`. No cookies |
| 401 | `{ "error": "Please sign in again.", "code": "auth_required" }` + header `WWW-Authenticate: Bearer`. Missing, invalid or expired token. The console refreshes the session once and retries, then shows sign-in |
| 403 (role) | `{ "error": "This account doesn't have access to the Agent Console.", "code": "not_super_admin" }` |
| 403 (origin) | `{ "error": "cross-origin request refused", "code": "cross_origin" }` |
| 403 (step-up, Approve, D11) | `{ "error": "Enter the code from your authenticator app to approve.", "code": "mfa_required" }` |
| 503 | `{ "error": "Sign-in is unavailable right now. Try again in a minute.", "code": "auth_unavailable" }` |
| New `GET /api/me` | 200 `{ "userId": "uuid", "email": "string", "role": "user" \| "super_admin", "aal": "aal1" \| "aal2" }`, `Cache-Control: no-store`; 401 as above |
| Removed | `POST /api/staff/login`, `POST /api/staff/logout`, `GET /api/staff/me` |
| `POST /api/agents/approve` | Body `{ id }` only. The `passphrase` field is gone (D11 replaces it) |

All error bodies keep the existing `{ error }` field, so old clients still show a message; `code` is new and machine-readable.

## How a menu change flows

1. **Change `data/menu.json`**: by hand in Claude Code, or through an approved Agent Console proposal (doc 04).
2. **Commit to `main`** (D1). Netlify continuous deployment starts a build on every push.
3. **Build (`node scripts/build.mjs`)**:
   1. Validate `data/menu.json` against `data/menu.schema.json` with Ajv, plus the semantic checks (unique ids, references, FDA calorie rounding). **Any error fails the build, and the live site stays on the last good deploy.**
   2. Copy it to `public/data/menu.json`.
   3. Write `menuVersion` + commit SHA into `public/sw.js` as the cache name (doc 02).
   4. Generate the agent list for the console from `.claude/agents/**`, live console agents (`console: true`) only (name, model, personality, never prompts in `public/`).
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

- **Store:** `getStore({ name: "availability", consistency: "strong" })`, one JSON value per shop day: key `2026-12-09` → `{ "guava-pastelito": { "soldOut": true, "by": "<user id>", "at": "…" } }`. Keyed by the shop's local date (`America/New_York`), so tomorrow starts fresh automatically.
- **Read:** `GET /api/availability` → today's map, with `Cache-Control: public, max-age=30` set by the Function itself (Netlify custom headers don't apply to Function responses). The app merges it over `availability.status` from `menu.json`.
- **Write:** `POST /api/availability` from the console, **`super_admin` required** (D9; a future `staff` role is an open question). Body `{ itemId, soldOut }`. It's **operational state, not a code change**, so no Approve step is needed. Each change is logged with `by` (the Supabase user id) and `at`.
- **Consistency:** Blobs default to *eventual* consistency (updates reach every edge within 60 s). Use **strong** consistency on this store so a toggle shows on the next read (reads are a little slower). Last write wins, which is fine for a toggle. Use `onlyIfMatch` with the ETag if two people could race.
- Blobs persist across deploys (site-wide store). Limits: key ≤ 600 bytes, store name ≤ 64 bytes, object ≤ 5 GB. The docs page doesn't state plan availability or pricing. **Confirm on Free before relying on it.**

## Functions and limits (Netlify)

| Function | Path | Notes |
|---|---|---|
| availability | `GET/POST /api/availability` | GET public. POST needs `super_admin` |
| weather (D13, proposed) | `GET /api/weather` | Public, read-only. Calls `api.weather.gov` for one fixed Miami point, 10-minute cache, stale up to 3 h, 503 on failure (the Home widget then hides). No key, no cost |
| me | `GET /api/me` | Any signed-in user. Returns `{ userId, email, role, aal }` so the console picks the screen (console or "no access"). Replaces `/api/staff/me` |
| agents-list | `GET /api/agents` | `super_admin`. Name, model, personality |
| agents-chat | `POST /api/agents/chat` | `super_admin`. Streams. **≤ 60 s**. **Rate-limited** |
| agents-jobs | `POST /api/agents/jobs` (background) + `GET /api/agents/jobs/:id` | `super_admin`. Long agent work, **≤ 15 min**. The token is checked when the job starts; on failure it writes `status: "unauthorized"` to the job record (a background Function can't return 401). Result written to Blobs, client polls |
| agents-proposals, agents-uploads | `/api/agents/proposals`, `/api/agents/uploads` | `super_admin` |
| nutrition-estimate | `POST /api/nutrition/estimate` | `super_admin`. USDA FDC lookups, results returned as a proposal. **Rate-limited** |
| agents-approve | `POST /api/agents/approve` | `super_admin` **+ `aal2`** (D11, proposed). Validates, then commits to `main` |

`/api/staff/login` and `/api/staff/logout` are **removed**: sign-in and sign-out happen in the browser directly against Supabase (D8). That frees the rate-limit rule login used; it moves to `/api/nutrition/estimate`. Supabase applies its own per-IP auth limits.

| Limit | Value |
|---|---|
| Synchronous and streaming run time | **60 s**, not configurable (streamed response ≤ 20 MB) |
| Background run time | **15 min**. Available on credit-based Free/Personal/Pro and Enterprise. Responds 202 immediately, retries after 1 then 2 min on error, no streaming |
| Buffered payload | 6 MB (binary ≈ 4.5 MB after Base64) |
| Background payload | 256 KB, so pass ids, not files |
| Memory | 1024 MB (can't be changed on Free) |
| Code-based **rate limits** | `config.rateLimit` (window ≤ 180 s, per IP + domain). **Free plan: 2 rules per project.** We use them on `/api/agents/chat` and `/api/nutrition/estimate`. Over the limit → 429. Enforcement can lag up to ~10 s |
| Custom headers | Apply to static files only. **Every Function sets its own** `Cache-Control` / `X-Content-Type-Options` |

## Environment variables (Free plan, D2)

| Variable | Used by | Secret? | Contexts |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | agents-chat, agents-jobs | **Secret** | Production (+ local test key) |
| `GITHUB_TOKEN`, `GITHUB_REPO` | agents-approve | **Secret** (token) | **Production only** |
| `USDA_FDC_API_KEY` | nutrition-estimate | **Secret** | Production (+ local `DEMO_KEY`) |
| `PROPOSAL_SIGNING_SECRET` | proposal HMAC signing (chat, jobs, nutrition, approve) | **Secret** (not a Supabase key) | Production |
| `SUPABASE_URL` | build (console config, CSP check), every console Function | **Public**, non-secret config | All |
| `SUPABASE_PUBLISHABLE_KEY` | build (console config), every console Function | **Public**, non-secret config (`sb_publishable_…`) | All |
| `CLAUDE_MODEL` | default model | No | All |

- **Removed:** `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH` (D8), and `SESSION_SECRET` (renamed `PROPOSAL_SIGNING_SECRET`; sessions are now Supabase's).
- **There is no Supabase secret key** (`sb_secret_…` or legacy `service_role`) in any env var, file or browser (D10). A secret key bypasses Row Level Security (https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09).
- Use the `sb_publishable_…` key, not the legacy `anon` JWT: Supabase deprecates `anon` and `service_role` in early 2027 (same page).
- The Google OAuth client secret and the SMTP password live in the Supabase dashboard only, never in Netlify or the repo.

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
    Content-Security-Policy = "default-src 'self'; script-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://<project>.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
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
[[headers]]
  for = "/console/*"
  [headers.values]
    Cache-Control = "no-store"
    X-Robots-Tag = "noindex"
```

**CSP change for Supabase:** `connect-src` adds the project origin `https://<project>.supabase.co`. The project URL is public, so it is written into `netlify.toml`; the build fails if it doesn't match `SUPABASE_URL`. `wss://` is not needed because we don't use Realtime. `script-src` stays `'self'` because supabase-js is served from `/vendor/`. Google sign-in is a top-level redirect (our page → Supabase → Google → Supabase callback → `/console/`), so it needs no `script-src`, `frame-src` or `connect-src` entry for Google. The customer pages get the same header but never call Supabase. A tighter per-path CSP (Supabase only on `/console/*`) is a follow-up: check first how Netlify combines two matching `Content-Security-Policy` rules, because when a page gets two CSPs, both are enforced.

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
- Supabase (all accessed 2026-12-09): API keys https://supabase.com/docs/guides/getting-started/api-keys · JWT signing keys https://supabase.com/docs/guides/auth/signing-keys · JWTs https://supabase.com/docs/guides/auth/jwts · JWT claims https://supabase.com/docs/guides/auth/jwt-fields · `getClaims` https://supabase.com/docs/reference/javascript/auth-getclaims · sessions https://supabase.com/docs/guides/auth/sessions · PKCE https://supabase.com/docs/guides/auth/sessions/pkce-flow · passwords https://supabase.com/docs/guides/auth/passwords · Google https://supabase.com/docs/guides/auth/social-sign-in/auth-google · redirect URLs https://supabase.com/docs/guides/auth/redirect-urls · user data and the profiles trigger https://supabase.com/docs/guides/auth/managing-user-data · RLS https://supabase.com/docs/guides/database/postgres/row-level-security · MFA https://supabase.com/docs/guides/auth/auth-mfa · SMTP https://supabase.com/docs/guides/auth/auth-smtp · rate limits https://supabase.com/docs/guides/auth/rate-limits · JS client https://supabase.com/docs/reference/javascript/introduction · sign out https://supabase.com/docs/reference/javascript/auth-signout · server package https://supabase.com/docs/reference/server/introduction
- Architecture decisions: [decisions/](decisions/) (D8–D11 = ADRs 0008–0011)
