# Verifying the access token in Netlify Functions (D10)

Sources (accessed 2026-12-09):
- getClaims: https://supabase.com/docs/reference/javascript/auth-getclaims
- JWTs: https://supabase.com/docs/guides/auth/jwts
- JWT fields: https://supabase.com/docs/guides/auth/jwt-fields
- JWT signing keys: https://supabase.com/docs/guides/auth/signing-keys
- getUser: https://supabase.com/docs/reference/javascript/auth-getuser
- Installed source: `@supabase/auth-js` 2.120.0, `GoTrueClient.getClaims` / `fetchJwk` (knowledge/node_modules), read 2026-12-09.

## Signing keys and JWKS

- Two systems: legacy **JWT secret** (HS256, "No longer recommended") and **signing keys** (asymmetric: `ES256` P-256 recommended, `RS256`; `HS256` "Not recommended for production").
- Public keys: `GET https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`. Edge cache 10 min; client libraries may cache another 10 min. It returns **no keys** when the project still uses the legacy secret.
- Migrate: Dashboard > JWT signing keys > "Migrate JWT secret" (creates a standby asymmetric key) > "Rotate keys". No downtime. Wait ≥ 1 h 15 min (with 1 h expiry) before revoking the legacy secret; then disable legacy `anon`/`service_role` keys. Rotate at least yearly.
- Private keys/shared secrets can't be extracted once on the new system.

## getClaims(token) exactly (2.120.0 source)

1. Decodes the JWT; rejects if `exp` is missing or past (`AuthInvalidJwtError`).
2. If `alg` is `HS*`, there is no `kid`, or WebCrypto is missing → falls back to `getUser(token)` (`GET /auth/v1/user`), i.e. a network call per request.
3. Otherwise looks up `kid` in its JWKS cache: a **module-level cache keyed by project, TTL 10 minutes, shared by every client in the process**. On miss it fetches `${SUPABASE_URL}/auth/v1/.well-known/jwks.json` (with the `apikey` header). Unknown `kid` → falls back to `getUser` too.
4. Verifies the signature with WebCrypto. Bad signature → `Invalid JWT signature`.
5. It does **not** check `iss`, `aud`, `role` or anything else. We do.

Netlify Functions are ephemeral: a cold start fetches the JWKS again (Supabase's edge serves it); warm invocations reuse it. Tested: examples/02-verify-token.test.mjs.

## Claims we check (jwt-fields)

Always present: `iss` (`https://<ref>.supabase.co/auth/v1`), `aud` (`authenticated`), `exp`, `iat`, `sub` (user UUID), `role` (Postgres role, `authenticated` — **not our role**), `aal` (`aal1`/`aal2`), `session_id`, `email`, `phone`, `is_anonymous`. Optional: `amr`, `app_metadata`, `user_metadata` (user-editable: never authorize on it).

Checks after getClaims: `iss === SUPABASE_URL + '/auth/v1'`, `aud === 'authenticated'`, `role === 'authenticated'`, `is_anonymous !== true`, `sub` present. Then the role read.

## Role read (per request, fail closed) and error codes (docs/03-architecture.md)

`GET ${SUPABASE_URL}/rest/v1/profiles?id=eq.<sub>&select=role` with headers `apikey: <publishable key>` and `Authorization: Bearer <user token>` (a plain `fetch`). It runs as `authenticated` under RLS, so only the caller's own row can come back.

| Step fails | Response |
|---|---|
| non-GET with a foreign `Origin` | 403 `cross_origin` |
| missing/malformed Bearer, bad signature, expired, wrong `iss`/`aud`/`role`, anonymous | 401 `auth_required` + `WWW-Authenticate: Bearer` |
| no profile row or role ≠ `super_admin` | 403 `not_super_admin` (`GET /api/me` returns the role instead) |
| Approve with `aal` ≠ `aal2` (D11 proposed) | 403 `mfa_required` |
| Supabase unreachable, role read errors | 503 `auth_unavailable` (fail closed) |

All with `Cache-Control: no-store`. Code: examples/lib/require-super-admin.mjs (`requireUser`, `requireSuperAdmin(req, { aal2 })`), tested in examples/02.

Why from the table: a role claim (Custom Access Token Hook) would stay stale until the token refreshes (column-security-and-roles.md). Removing a super_admin works on their next request.

## Fallback and alternatives

- Before the ES256 migration: same code works (getClaims asks Auth). The documented raw check is `GET /auth/v1/user` with `apikey` + Bearer; 200 = valid. Supabase "strongly advises against" verifying HS256 with the shared secret (and we never hold it).
- `jose`: `createRemoteJWKSet(new URL('https://<ref>.supabase.co/auth/v1/.well-known/jwks.json'))` + `jwtVerify(jwt, JWKS, { issuer, audience: 'authenticated' })`. Equivalent; one more dependency.
- Issued tokens stay valid until `exp` after sign-out or deletion. For extra-sensitive actions the docs suggest checking `session_id` against `auth.sessions` (not reachable with the publishable key; not used).
- Never log the `Authorization` header, tokens or emails. Log user id, path, verdict.
