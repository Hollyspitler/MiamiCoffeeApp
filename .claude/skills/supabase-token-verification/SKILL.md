---
name: supabase-token-verification
description: "Verify the Supabase access token and the super_admin role in every console Netlify Function (D10): Origin check, Bearer token, supabase.auth.getClaims against the project's JWKS (ES256), iss/aud/role/is_anonymous checks, role read from public.profiles under RLS with the publishable key and the user's token, fail closed, aal2 at Approve (D11 proposed), and the docs/03 error codes. Use when writing, reviewing or testing any Function behind the console, GET /api/me, or the auth contract."
---

# Supabase token verification in Functions (D10)

Code: `knowledge/supabase-auth-engineer/examples/lib/require-super-admin.mjs` (`makeAuth` → `requireUser`, `requireSuperAdmin(req, { aal2 })`), tested offline by `examples/02-verify-token.test.mjs` with the real `getClaims`. Facts: `knowledge/supabase-auth-engineer/docs/token-verification.md`. Contract: `docs/03-architecture.md`.

## The gate (every console Function, before any work)

1. Non-GET and `Origin` ≠ site origin → **403 `cross_origin`**.
2. `Authorization: Bearer <jwt>` missing/malformed → **401 `auth_required`** + `WWW-Authenticate: Bearer`.
3. `supabase.auth.getClaims(jwt)` on a client built from `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` with `{ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }`. It checks signature and `exp` only. Error → 401; Supabase unreachable → **503 `auth_unavailable`**.
4. Then check `iss === SUPABASE_URL + '/auth/v1'`, `aud === 'authenticated'`, `role === 'authenticated'` (the Postgres role, not ours), `is_anonymous !== true`, `sub` present → else 401.
5. Role: `fetch(SUPABASE_URL + '/rest/v1/profiles?id=eq.' + sub + '&select=role', { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + jwt } })`. Runs as the user under RLS. Error → **503** (fail closed). No row / not `super_admin` → **403 `not_super_admin`** (`GET /api/me` returns the role instead).
6. Approve only (D11 proposed): `aal !== 'aal2'` → **403 `mfa_required`**.

All responses `Cache-Control: no-store`. Background Functions run the gate before any work and write `error: "unauthorized"` to the job record.

## Must know

- **Prerequisite: ES256 signing keys.** With the legacy HS256 secret the JWKS is empty and `getClaims` calls Auth (`GET /auth/v1/user`) on every request; it still works, just slower. Unknown `kid` also falls back to that call.
- supabase-js caches the JWKS per process for 10 minutes (Supabase's edge another 10); a cold start fetches it again.
- Never `getSession()` on a server, never authorize on `user_metadata`, never log the token or email. Don't set `global.headers.Authorization` on a supabase-js client ("no longer recommended"); use the plain fetch above. `@supabase/server` is the official alternative once its env format is confirmed.
- Issued tokens stay valid until `exp` (1 h default) after sign-out; the per-request role read limits the damage.
- **No Supabase secret key, ever.** Tests assert the gate never references one.

## Tests every Function needs

200 super_admin · 401 none/expired/forged/wrong kid/wrong iss or aud/anonymous · 403 `user` · 403 cross-origin · 503 Supabase down · Approve: 403 `mfa_required` on `aal1`, and zero GitHub calls on any refusal.
