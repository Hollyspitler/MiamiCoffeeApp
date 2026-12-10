# 0010. Project URL and publishable key only; every console Function checks the token and the role on every request

Date: 2026-12-09 · Status: **accepted** (owner request, 2026-12-09) · Deciders: owner, software-architect, security-engineer, supabase-auth-engineer

## Context

The Functions must know who is calling and whether they are `super_admin`. Supabase offers a publishable key (safe to ship) and a secret key that bypasses all RLS. The owner said: use only the project URL and the publishable key, never the secret key.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. **Publishable key + the user's own token**: verify the JWT with `getClaims()` against the project JWKS, read the role under RLS with the user's token | No god-key anywhere. A leak of every env var gives no Supabase admin power | Needs asymmetric signing keys for local verification. One Supabase call per request for the role |
| B. **Secret key on the server** (`sb_secret_…`, or legacy `service_role`) to read any profile | Simple admin queries | Bypasses every RLS policy; "a leaked secret key exposes all of your project's data" (https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09). On the Free plan every env var also reaches the build (0002). **Rejected** by the owner |
| C. Verify with the legacy shared JWT secret (HS256) in our env | No network call | It is a secret; Supabase says HS256 is "not recommended for production" and the legacy system is "no longer recommended" (https://supabase.com/docs/guides/auth/signing-keys, accessed 2026-12-09) |
| D. Trust a role claim in the token (custom access token hook) | No role lookup | Stale up to the token expiry; see 0009 option B |

## Decision

**Option A.** Keys:

- `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) are **public, non-secret config**. The publishable key is "safe to expose online" (same API keys page). They are still set as Netlify env vars and injected at build into the console's config. Use the new publishable key, not the legacy `anon` JWT: Supabase deprecates `anon`/`service_role` in early 2027 (same page).
- **No Supabase secret key anywhere**: not in the browser, not in Netlify env vars, not in the repo.
- `PROPOSAL_SIGNING_SECRET` (was `SESSION_SECRET`) stays a server secret for HMAC-signing proposals. It is not a Supabase key. GitHub, Claude and USDA secrets are unchanged.

Every console Function, on every request, via one shared helper `requireSuperAdmin(req)`:

1. **Same-origin** check for non-GET (`Origin` must equal our origin) → else 403 `cross_origin`.
2. Read `Authorization: Bearer <access token>` → missing → 401 `auth_required`.
3. **Verify** with `supabase.auth.getClaims(token)` on a per-request client (`persistSession: false, autoRefreshToken: false, detectSessionInUrl: false`). It verifies against `https://<project>.supabase.co/auth/v1/.well-known/jwks.json` with WebCrypto when the project uses **asymmetric signing keys**; **with a symmetric (HS256) key it "always sends a request similar to `getUser()`"** to Auth (https://supabase.com/docs/reference/javascript/auth-getclaims, accessed 2026-12-09), and the JWKS is empty. So enabling ES256 signing keys is a setup prerequisite (build-plan phase 0); `GET /auth/v1/user` is the fallback. Also check `iss`, `aud = authenticated`, `exp`, `is_anonymous = false`. Invalid/expired → 401 `auth_required`.
4. **Read the role** with a plain `fetch` to `<SUPABASE_URL>/rest/v1/profiles?id=eq.<sub>&select=role`, headers `apikey: <publishable key>` and `Authorization: Bearer <the user's token>`, so RLS returns only their row. Anything but `super_admin` → 403 `not_super_admin`. Supabase unreachable or paused → 503 `auth_unavailable` (fail closed).

The role is read from the table on every request, never trusted from JWT claims, so removing a `super_admin` takes effect immediately.

## Consequences

- Good: no key in our env can read or change other people's data; a demotion is instant.
- Bad: each console request makes one Supabase call (role) and, per cold start, one JWKS fetch (cached at the Supabase edge; ephemeral functions refetch per new instance — getClaims page). Acceptable for one-person console traffic.
- Bad: a signed-out token stays valid until `exp` (sessions page). Approve gets extra checks in 0011.
- Why a plain `fetch` for the role: a supabase-js client with a custom `global.headers.Authorization` is "no longer recommended" (https://supabase.com/docs/guides/auth/jwts, accessed 2026-12-09). `@supabase/server` (`verifyAuth` + `createContextClient`, Node 22) is the official stateless option, but its env setup outside Supabase's runtime is unconfirmed (https://supabase.com/docs/reference/server/introduction, accessed 2026-12-09); it is a later option (build-plan phase 2 spike).
- The background job (`agents-jobs`) answers 202 before it runs, so on a failed check it writes `unauthorized` to its job record instead of returning 401.
- Auth endpoints are never proxied through Functions: Supabase IP forwarding needs a secret key (https://supabase.com/docs/guides/auth/rate-limits, accessed 2026-12-09).

## Links

docs/README.md (D10) · docs/03-architecture.md (Per-request check, Environment variables) · docs/build-plan.md phases 0 and 2

## Implementation note (2026-12-10)

Built as decided. The phase 2 spike chose option (a): `supabase-js` `auth.getClaims()` plus a plain `fetch` to `/rest/v1/profiles` with the publishable key and the user's token (`netlify/functions/_lib/auth.mjs`). The build (`scripts/build.mjs`) refuses an `sb_secret_` or `service_role` key and a CSP `connect-src` that doesn't name `SUPABASE_URL`. `PROPOSAL_SIGNING_SECRET` falls back to `SESSION_SECRET` until the owner renames it in Netlify.
