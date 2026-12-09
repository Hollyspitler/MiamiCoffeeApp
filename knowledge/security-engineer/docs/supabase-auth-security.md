# Supabase Auth: what to check in a security review (D8–D11)

Replaces the retired "staff and owner sign-in" note (shared staff password, owner passphrase, scrypt hashes, `__Host-mcc_session` cookie, `SESSION_SECRET`: all superseded by D8–D10 on 2026-12-09).

Sources (accessed 2026-12-09):
- Supabase API keys: https://supabase.com/docs/guides/getting-started/api-keys
- Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- User management (profiles + trigger): https://supabase.com/docs/guides/auth/managing-user-data
- getClaims: https://supabase.com/docs/reference/javascript/auth-getclaims
- JWT signing keys: https://supabase.com/docs/guides/auth/signing-keys
- JWT fields: https://supabase.com/docs/guides/auth/jwt-fields
- Sessions: https://supabase.com/docs/guides/auth/sessions
- MFA: https://supabase.com/docs/guides/auth/auth-mfa
- PostgreSQL REVOKE: https://www.postgresql.org/docs/current/sql-revoke.html
- Project wording: `docs/04-agent-console-and-security.md` §4.4. Detailed notes and tested code: `knowledge/supabase-auth-engineer/`.

## The one control that matters most

If `authenticated` keeps the default `UPDATE` grant on `public.profiles`, any registered user can set their own role to `super_admin`, pass every Function check and Approve a commit to `main`. New `public` tables grant every privilege to `anon`, `authenticated` and `service_role`, policies don't remove grants, and a column-level revoke "will have no effect" while the table-level grant exists. Rate it **High** if missing.

## Checklist

| Area | Pass when | Severity if not |
|---|---|---|
| Keys | Only `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, "safe to expose"). No `sb_secret_`, `service_role` or JWT secret anywhere (repo, Netlify, browser). A secret key bypasses RLS (`BYPASSRLS`) | High |
| Grants | `revoke all on table public.profiles from anon, authenticated`; only `grant select ... to authenticated` | High |
| RLS | Enabled; select policy `to authenticated using ((select auth.uid()) = id)`; no insert/update/delete policies in v1; every policy names its role | High |
| Guard trigger | Role/id change or non-`user` insert raises unless `current_user = 'postgres'` | Medium (defence in depth) |
| Sign-up trigger | `security definer set search_path = ''`, qualified names, always `role = 'user'`, never reads a role from metadata | High |
| Helpers | Any `security definer` helper lives in `private`, not an exposed schema | High |
| Authorization source | Role read from `profiles` per request; never from `user_metadata` (user-editable) or a stale JWT claim | High |
| Gate order | Origin (non-GET) → Bearer → `getClaims` → `iss`/`aud`/`role`/`is_anonymous` → role read under RLS → `aal2` on Approve | High |
| Fail closed | Any Supabase/network error → 503 `auth_unavailable`, never 200 | High |
| Signing keys | Project on ES256; legacy JWT secret revoked after rotation; legacy keys disabled | Medium (HS256 still verified via Auth, slower) |
| Tokens | Never logged; `Cache-Control: no-store`; CSP `script-src 'self'`, `connect-src 'self' https://<ref>.supabase.co`, no `unsafe-inline` (tokens are in JS-readable storage) | High for XSS paths |
| Sign-out | Normal button `signOut({ scope: 'local' })`; issued tokens stay valid until `exp` (1 h), the per-request role read limits a removed admin | Low |
| Step-up (D11 proposed) | Approve requires `aal === 'aal2'`; `reauthenticate()` is not a step-up (password changes only) | Medium |
| Proposal HMAC | `PROPOSAL_SIGNING_SECRET` (replaces `SESSION_SECRET`), canonical JSON, `timingSafeEqual`, 30 min `exp` | High |

## Residual risks to tell the owner

- Open registration is by design: a `user` has no power, but it adds rows and email traffic (CAPTCHA and custom SMTP limits).
- A stolen `super_admin` session (XSS, shared device) works until it expires; MFA (D11) and short sessions limit it.
- A deleted or demoted admin's token passes `getClaims` until `exp` but fails the role read.

Tested by: `examples/01-auth-config-audit.mjs` (this folder) and `knowledge/supabase-auth-engineer/examples/01`–`03`.
