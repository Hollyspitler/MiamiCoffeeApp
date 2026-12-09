# Knowledge: Supabase Auth engineer (`supabase-auth-engineer`)

`supabase-auth-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`; D8–D10 are the Supabase Auth decisions, D11 is proposed), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file (accessed 2026-12-09). Recheck a source before relying on a limit, default or API detail that may have changed. Never invent an API detail: if it isn't here, read the official page.

**What belongs here:** notes from official Supabase and Google pages (each with its URL and access date), the tested SQL and gate code the build reuses, and owner documents about auth (dashboard screenshots without keys, decisions, SMTP provider choice). **Never** a key, token, password, SMTP credential, Google client secret, email address or user id: the repo is public. Never a Supabase secret key (D10).

## Reference notes (`docs/`)

- [api-keys.md](docs/api-keys.md): publishable vs secret keys, Postgres roles, why we only use the publishable key
- [password-auth.md](docs/password-auth.md): sign up, log in, forgot/reset password, email confirmation, password strength
- [google-sign-in.md](docs/google-sign-in.md): Continue with Google with `signInWithOAuth`, Google Cloud client, consent screen, branding rules
- [supabase-js-auth-reference.md](docs/supabase-js-auth-reference.md): createClient options, every auth call we use, vendoring without a bundler, `@supabase/server`
- [token-verification.md](docs/token-verification.md): signing keys, JWKS, exactly what `getClaims` does, claims to check, role read, fallbacks
- [sessions-pkce-and-redirects.md](docs/sessions-pkce-and-redirects.md): token lifetimes, PKCE, `signOut` scope, Site URL and redirect allow list
- [profiles-trigger-and-rls.md](docs/profiles-trigger-and-rls.md): profiles table, sign-up trigger, grants, RLS, security definer helpers, first super_admin
- [column-security-and-roles.md](docs/column-security-and-roles.md): column privileges, RBAC with a custom access token hook vs a role table read per request
- [mfa-and-step-up.md](docs/mfa-and-step-up.md): TOTP, `aal2`, `amr`, why `reauthenticate()` is not a step-up, D11
- [rate-limits-and-smtp.md](docs/rate-limits-and-smtp.md): Auth rate limits, built-in vs custom SMTP, CAPTCHA
- [setup-checklist-and-csp.md](docs/setup-checklist-and-csp.md): the owner's dashboard steps (Supabase, Google, Netlify) and the CSP changes

## Worked examples (`examples/`)

Run all: `cd knowledge && npm install && npm run examples`. Dev-only dependencies: `@electric-sql/pglite`, `@supabase/supabase-js` (2.120.0 when tested).

- [profiles.sql](examples/profiles.sql): **the** D9 SQL (table, grants, RLS, sign-up trigger, guard trigger, `private.is_super_admin()`). The build plan reuses this file as-is.
- [01-profiles-rls.test.mjs](examples/01-profiles-rls.test.mjs): runs `profiles.sql` in PGlite with a stub `auth` schema and proves: new user → `user`; own row only; no update/insert/delete; role change blocked even after an accidental re-grant; owner promotion/demotion; cascade. **Ran and passed 2026-12-09 (5 tests)**
- [lib/require-super-admin.mjs](examples/lib/require-super-admin.mjs): the auth gate every console Function runs (Origin → Bearer → `getClaims` → iss/aud/role/anonymous → role read via REST under RLS → optional `aal2`). Publishable key only.
- [02-verify-token.test.mjs](examples/02-verify-token.test.mjs): the gate with the real supabase-js `getClaims()` offline (ES256 key pair, fake JWKS and PostgREST): 200, 401 (expired, bad signature, unknown kid, HS256 fallback, wrong iss/aud, anonymous, missing header), 403 (role `user`, cross-origin, no `aal2`), 503 (role read fails), role in `user_metadata` ignored, Supabase unreachable → 503, `requireUser` for `/api/me`, JWKS cached, no secret key referenced. **Ran and passed 2026-12-09 (13 tests)**
- [03-auth-flow-calls.test.mjs](examples/03-auth-flow-calls.test.mjs): the exact Auth endpoints and PKCE parameters supabase-js sends for sign up, log in, reset, Google, sign out (local). **Ran and passed 2026-12-09 (6 tests)**

## Adding to this folder

- New reference notes go in `docs/` with the source URL and "accessed <date>" at the top.
- Run every example before committing. If supabase-js changes behaviour (the tests pin it), update the note and say so.
- Owner documents start with the date, e.g. `2027-01-15-smtp-provider.md`.
