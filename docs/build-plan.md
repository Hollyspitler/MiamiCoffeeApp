# Build plan: Supabase Auth for the Agent Console (D8–D11)

**Status (2026-12-10): built.** Phases 1–3 and 5–6 are implemented and tested; phase 7 is in progress (Supabase dashboard settings and the first `super_admin` are owner steps in `docs/setup.md`). Phase 4 (D11, TOTP at Approve) waits for the owner's decision.

| Phase | Result |
|---|---|
| 0 | Project `MiamiCoffeeApp` created by the owner. Dashboard settings (URL config, email templates, SMTP, Google, ES256 keys) are owner steps in `docs/setup.md` §2 |
| 1 | `supabase/migrations/0001_profiles.sql` applied to the project; every acceptance check run on the real database inside a rolled-back transaction (trigger → `user`, own row only, role/insert/delete refused, anon refused, SQL editor can promote). Supabase security advisor: no findings |
| 2 | `_lib/auth.mjs` (`requireUser`, `requireSuperAdmin`), `/api/me`; every console Function switched; old session/password code deleted. Spike result: option (a), `getClaims()` + a plain fetch to `/rest/v1/profiles`. `PROPOSAL_SIGNING_SECRET` with a `SESSION_SECRET` fallback for the cut-over |
| 3 | Log in, sign up + confirm, forgot/reset (`/console/reset/`), Continue with Google (PKCE), no access, log out |
| 4 | Not started (D11 proposed). Approve requires `super_admin` only for now; the passphrase step-up is gone |
| 5 | CSP `connect-src` names the project; build fails on a secret-looking key or a CSP mismatch; service worker never caches `/api/me`, `/vendor/`, console or Supabase |
| 6 | 49 unit tests (incl. the 401/403/503 matrix on every console Function), 47 e2e (both phones) against a fake Supabase in `tests/fakes.mjs` |
**Decisions:** D8–D11 in [README.md](README.md) and [decisions/0008–0011](decisions/). **Design:** [03-architecture.md](03-architecture.md) § "Supabase Auth for the Agent Console".
**Lead builder:** `supabase-auth-engineer`, with `netlify-engineer`, `agent-console-engineer`, `frontend-engineer`, `pwa-mobile-engineer`, `qa-engineer` and `security-engineer` as named per phase. `software-architect` checks each phase against ADRs 0008–0011 before merge.

## Starting point: the code on the dev branch

A built version of the menu app and the Agent Console exists on the dev branch **`claude/adoring-turing-s2e9fq`** (not yet on `main`). It uses the **old D6 design**: a shared staff password, an owner passphrase, scrypt hashes in env vars and an HMAC-signed `__Host-mcc_session` cookie. Phases 2–5 modify that code; they don't start from scratch.

Files the auth change touches on that branch:

| File | What changes |
|---|---|
| `netlify/functions/_lib/session.mjs` | **Deleted.** Replaced by `_lib/auth.mjs` (`requireSuperAdmin`, `requireUser`) |
| `netlify/functions/_lib/passwords.mjs`, `scripts/hash-secret.mjs` | **Deleted** (no password hashes of ours any more); drop the `hash` npm script |
| `netlify/functions/staff-auth.mjs` | **Deleted** (`/api/staff/login`; sign-in moves to the browser → Supabase). Its rate-limit rule moves to `nutrition-estimate.mjs` |
| `netlify/functions/staff-session.mjs` | **Replaced** by `me.mjs` (`GET /api/me`); logout is client-side |
| `netlify/functions/agents-approve.mjs` | `requireSuperAdmin` + `aal2` (D11) instead of owner session + passphrase; `approvedBy` = user id; `PROPOSAL_SIGNING_SECRET` |
| `agents-chat.mjs`, `agents-jobs.mjs`, `agents-job-status.mjs`, `agents-list.mjs`, `agents-proposals.mjs`, `agents-uploads.mjs`, `availability.mjs` (POST), `nutrition-estimate.mjs` | `requireSession(req)` → `await requireSuperAdmin(req)`; drop `Set-Cookie`; `SESSION_SECRET` → `PROPOSAL_SIGNING_SECRET`; `requestedBy` = user id |
| `netlify/functions/_lib/http.mjs` | `error()` gains a `code`; 401 adds `WWW-Authenticate: Bearer` |
| `public/console/index.html`, `console.js`, `console.css`, `sse.js` | New sign-in / sign-up / forgot / reset / no-access / MFA screens; `api()` sends `Authorization: Bearer`; passphrase field removed |
| `public/console/reset/index.html` (new), `public/console/config.js` (generated), `public/vendor/supabase-js.mjs` (generated) | New |
| `scripts/build.mjs` | Vendor supabase-js; write `console/config.js`; check the CSP origin matches `SUPABASE_URL` |
| `src/sw.js` | Ignore cross-origin requests; network-only for `/console/*`, `/vendor/*`, console `/api/*`, anything with `Authorization` |
| `netlify.toml` | CSP `connect-src 'self' https://<project>.supabase.co`; header comment about secrets |
| `scripts/serve.mjs`, `tests/fakes.mjs`, `tests/helpers.mjs` | Remove local passwords; add a **fake Supabase** (JWKS, `/auth/v1/*`, `/rest/v1/profiles`) with locally signed ES256 test tokens |
| `tests/unit/lib.test.mjs`, `tests/unit/functions.test.mjs`, `tests/e2e/console.spec.mjs` | Session tests → token/role tests; e2e sign-in via the fake |
| `package.json`, `package-lock.json` | Add pinned `@supabase/supabase-js` (exact version) and `esbuild` as devDependencies |
| `README.md`, `CLAUDE.md`, `docs/setup.md` on that branch | Setup steps (phase 7) |

Reuse the tested examples in `knowledge/supabase-auth-engineer/examples/` (`01-profiles-rls.test.mjs`, `02-verify-token.test.mjs`, `03-auth-flow-calls.test.mjs`, and `profiles.sql` once agent-builder adds it) rather than rewriting them.

## Phase overview

| Phase | What | Owner / agent | Blocks |
|---|---|---|---|
| 0 | Supabase project, ES256 signing keys, URL config, Google OAuth client, custom SMTP | **Owner** (dashboards), guided by `supabase-auth-engineer` | 1–7 |
| 1 | `profiles` migration with RLS | `supabase-auth-engineer`; review `security-engineer` | 2 |
| 2 | `requireSuperAdmin(req)` + every console Function switched | `supabase-auth-engineer` + `agent-console-engineer`, `netlify-engineer` | 3, 4 |
| 3 | Console UI: sign-up, log-in, log-out, forgot/reset, Google, no-access | `frontend-engineer` + `agent-console-engineer`; `ux-designer-apple-hig`, `ui-designer-apple-liquid-glass` | 6 |
| 4 | Approve step-up (D11) | `supabase-auth-engineer` + `agent-console-engineer` | 6 (only after the owner confirms D11) |
| 5 | CSP, headers, service worker | `netlify-engineer` + `pwa-mobile-engineer` | 6 |
| 6 | Tests and security review | `qa-engineer`; review `security-engineer` | 7 |
| 7 | Setup docs, first `super_admin`, rollout and rollback | `netlify-engineer` + owner | — |

## Phase 0. Supabase project and external setup (owner, guided)

Steps:

1. Create a Supabase project (region near Miami, e.g. US East). Decide Free vs Pro (README open question 11: Free projects pause after 7 days of low activity — https://supabase.com/docs/guides/platform/free-project-pausing, accessed 2026-12-09).
2. **API keys:** copy the project URL and the **publishable** key (`sb_publishable_…`). Don't copy or create any secret key for this app. Plan to disable the legacy `anon` and `service_role` keys (deprecated early 2027 — https://supabase.com/docs/guides/getting-started/api-keys, accessed 2026-12-09).
3. **JWT signing keys:** Settings → JWT signing keys → "Migrate JWT secret", then rotate to the new **ES256** key. No downtime; wait at least 1 h 15 min (for a 1 h token expiry) before revoking the legacy secret (https://supabase.com/docs/guides/auth/signing-keys, accessed 2026-12-09). Keep access-token expiry at the default 1 hour.
4. **Auth → URL configuration:** Site URL = production origin. Redirect URLs = exactly `<site>/console/` and `<site>/console/reset/` (+ `http://localhost:4173/**` for dev only; deploy previews `https://**--<site>.netlify.app/**` only if wanted) (https://supabase.com/docs/guides/auth/redirect-urls, accessed 2026-12-09).
5. **Email provider:** "Confirm email" on. Minimum password length ≥ 8. Edit the **Confirm signup** template to link to `{{ .SiteURL }}/console/?token_hash={{ .TokenHash }}&type=email` and **Reset password** to `{{ .SiteURL }}/console/reset/?token_hash={{ .TokenHash }}&type=recovery` (the `token_hash` + `verifyOtp` pattern; https://supabase.com/docs/guides/auth/passwords, accessed 2026-12-09).
6. **Custom SMTP (launch blocker):** pick a provider (README open question 10), verify a sending subdomain with DKIM, SPF and DMARC, enter host/port/user/password in the Supabase dashboard (never in Netlify or the repo). In the dashboard the email limit becomes 30/hour (https://supabase.com/docs/guides/auth/auth-smtp, accessed 2026-12-09).
7. **Google:** in Google Cloud → Google Auth Platform: consent screen (scopes `openid`, email, profile only), OAuth client type **Web application**, Authorized JavaScript origins = production origin, Authorized redirect URI = `https://<project>.supabase.co/auth/v1/callback`. Paste client ID + secret into Supabase → Auth → Providers → Google (https://supabase.com/docs/guides/auth/social-sign-in/auth-google, accessed 2026-12-09). Optionally start brand verification (a few business days).
8. **MFA:** enable TOTP (needed for phase 4 if D11 is confirmed). Confirm TOTP is free on the chosen plan.
9. Optional: CAPTCHA (Turnstile or hCaptcha) on sign-up and reset if registration stays open (open question 9).
10. Netlify env vars: add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `PROPOSAL_SIGNING_SECRET` (new random 32 bytes). Remove `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH`, `SESSION_SECRET` **at cut-over** (phase 7), not before.

Acceptance checks:

- `GET https://<project>.supabase.co/auth/v1/.well-known/jwks.json` returns at least one key with `"alg": "ES256"` (it returns no keys with HS256 only).
- A test sign-up to a non-team address receives the confirmation email from the custom sender within a minute.
- Google sign-in on the production origin shows the consent screen and lands on `/console/`.
- No secret key appears in Netlify env vars or the repo (`git grep -n "sb_secret_\|service_role"` finds only docs).

## Phase 1. `profiles` migration with RLS

Steps:

1. Add `supabase/migrations/0001_profiles.sql`, copied from the tested `knowledge/supabase-auth-engineer/examples/profiles.sql`:
   - `public.profiles` (`id uuid primary key references auth.users(id) on delete cascade`, `role text not null default 'user' check (role in ('user','super_admin'))`, `display_name text`, `created_at timestamptz not null default now()`).
   - `revoke all on public.profiles from anon, authenticated;` then `grant select on public.profiles to authenticated;` (new public tables grant everything to `anon` and `authenticated` by default — https://supabase.com/docs/guides/database/postgres/row-level-security, accessed 2026-12-09; a column-level revoke does nothing while a table grant exists — https://www.postgresql.org/docs/current/sql-revoke.html, accessed 2026-12-09). Column `update (display_name)` only if it ever becomes editable.
   - `alter table public.profiles enable row level security;` one policy: `for select to authenticated using ((select auth.uid()) = id)`.
   - Sign-up trigger: `security definer`, `set search_path = ''`, schema-qualified names, after insert on `auth.users`, **always role `user`**, never reads metadata for the role.
   - Guard trigger: `BEFORE UPDATE` refuses a `role` change unless the session user is the owner's SQL editor role (`postgres`).
   - Any role helper for future policies lives in a non-exposed `private` schema.
2. The owner runs it in the Supabase SQL editor (or `supabase db push` if the CLI is adopted later).

Acceptance checks (run against PGlite or the Supabase CLI locally, then against the project):

- A new `auth.users` row creates exactly one profile with role `user`.
- User A selects `profiles` → only A's row. `anon` selects → error/no rows.
- User A `update profiles set role='super_admin'` → refused (privilege error). Insert/delete → refused.
- `postgres` can set a role; the guard trigger allows it.
- Sign-up still works end to end (a failing trigger blocks every sign-up — https://supabase.com/docs/guides/auth/managing-user-data, accessed 2026-12-09).

## Phase 2. `requireSuperAdmin(req)` and every console Function

Steps:

1. **Spike (½ day):** compare (a) `supabase-js` `auth.getClaims(jwt)` + a plain `fetch` to `/rest/v1/profiles?id=eq.<sub>&select=role` with `apikey` + the user's Bearer token, against (b) `@supabase/server` `verifyAuth` + `createContextClient` on Node 22 (https://supabase.com/docs/reference/server/introduction, accessed 2026-12-09). Pick (a) unless (b) works with our env vars and no secret key. Record the result in the ADR 0010 follow-ups.
2. Write `netlify/functions/_lib/auth.mjs`:
   - `requireUser(req)` → Origin check (non-GET) → Bearer token → `getClaims` (fresh client, `persistSession/autoRefreshToken/detectSessionInUrl: false`) → check `iss`, `aud`, `role = authenticated`, `is_anonymous = false`, `exp` → role read → returns `{ userId, email, role, aal }`.
   - `requireSuperAdmin(req, { aal2 = false })` → `requireUser` + `role === "super_admin"` (+ `aal === "aal2"` when asked).
   - Errors as `HttpError` with the codes in docs/03 (`cross_origin`, `auth_required`, `not_super_admin`, `mfa_required`, `auth_unavailable`). Fail closed on any network error. Log user id + verdict only, never the token.
3. Switch every console Function (table above) to `await requireSuperAdmin(req)`. `availability.mjs`: GET stays public, POST requires it. `agents-jobs.mjs` (background): on failure write `{ status: "unauthorized" }` to the job record and return.
4. Add `me.mjs` (`GET /api/me`, `requireUser`). Delete `staff-auth.mjs`, `staff-session.mjs`, `_lib/session.mjs`, `_lib/passwords.mjs`, `scripts/hash-secret.mjs`.
5. Rename `SESSION_SECRET` → `PROPOSAL_SIGNING_SECRET` in proposal signing and `requireEnv` calls.
6. Rate limits (2 rules on Free): `agents-chat` and `nutrition-estimate`.
7. Update the contract checks in `knowledge/software-architect/examples/02-api-contracts.mjs` with the 401/403/503 bodies (hand-off).

Acceptance checks:

- `git grep -n "requireSession\|SESSION_SECRET\|STAFF_PASSWORD_HASH\|OWNER_PASSPHRASE_HASH\|mcc_session"` on the branch finds nothing outside docs history.
- Every console Function returns 401 with no token, 401 with an expired or wrongly signed token, 403 `not_super_admin` for a `user`, 200 for a `super_admin`; `GET /api/availability` is 200 without a token.
- Demoting the super_admin in SQL → the very next request is 403.
- Supabase unreachable (fake down) → 503 `auth_unavailable`, never 200.

## Phase 3. Console UI

Steps:

1. Build step: bundle the pinned `@supabase/supabase-js` with esbuild into `public/vendor/supabase-js.mjs`; write `public/console/config.js` (URL + publishable key). Both are generated, not committed.
2. `public/console/auth.js`: `createClient(..., { auth: { flowType: "pkce", detectSessionInUrl: true } })`; `api()` adds `Authorization: Bearer <access_token>`; on 401 call `refreshSession()` once and retry, then show sign-in.
3. Screens (all on `/console/`, bilingual-ready text, one `<h1>`/`<h2>` each, labelled fields, errors in `role="alert"`):
   - **Log in:** email, password, "Log in", "Continue with Google", "Forgot password?", "Create an account".
   - **Sign up:** email, password (min 8, `autocomplete="new-password"`), "Create account" → "Check your email to confirm".
   - **Confirm landing:** `?token_hash&type=email` → `verifyOtp` → continue.
   - **Forgot password:** email → `resetPasswordForEmail(email, { redirectTo: "<site>/console/reset/" })` → same message whether or not the account exists.
   - **Reset page** `/console/reset/`: `?token_hash&type=recovery` → `verifyOtp` → new password twice → `updateUser({ password })` → back to console.
   - **Continue with Google:** `signInWithOAuth({ provider: "google", options: { redirectTo: "<site>/console/" } })`. Button follows Google's branding rules ("Continue with Google", standard G logo).
   - **No access** (role `user`): "Signed in as … This account doesn't have access to the Agent Console." + Log out. Nothing else loads.
   - **Log out:** `signOut({ scope: "local" })`, clear console state, show Log in.
   - **Agents page, chat, proposals, today, nutrition, jobs:** shown only after `/api/me` says `super_admin`; every call is still checked server-side.
4. Show URL-fragment errors (`error_description`) as a plain message.

Acceptance checks: each flow works against the fake Supabase (phase 6); a `user` never sees console data; no inline scripts; keyboard-only and VoiceOver pass for every screen.

## Phase 4. Approve step-up (D11, only after the owner confirms)

Steps:

1. MFA enrollment screen for `super_admin` (`mfa.enroll({ factorType: "totp" })` → QR + code → `mfa.challengeAndVerify`). Warn that enrolling signs out other sessions.
2. Before Approve, if `mfa.getAuthenticatorAssuranceLevel()` says `currentLevel !== "aal2"`, ask for the 6-digit code.
3. `agents-approve.mjs`: `requireSuperAdmin(req, { aal2: true })` → 403 `mfa_required` otherwise. Remove the `passphrase` field.
4. Document lost-device recovery (owner deletes the factor in the dashboard/SQL).
5. If the owner chooses the "recent sign-in" alternative instead, write a new ADR first.

Acceptance checks: Approve with an `aal1` token → 403 `mfa_required`; with `aal2` → commit; a `user` with `aal2` → 403 `not_super_admin`.

## Phase 5. CSP, headers and service worker

Steps:

1. `netlify.toml`: `connect-src 'self' https://<project>.supabase.co`; keep `script-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; `/console/*` keeps `no-store` + `noindex`.
2. Build check: the CSP origin equals `new URL(SUPABASE_URL).origin`, else the build fails.
3. `src/sw.js`: first line of the fetch handler ignores any cross-origin request (no `respondWith`); `/console/*`, `/vendor/*`, console `/api/*` and any request with an `Authorization` header are network-only and never cached.
4. Every Function response keeps `Cache-Control: no-store` for authenticated data.

Acceptance checks: no CSP violations in the console during every phase-6 e2e flow; the cache storage after a console session contains no `/api/*` console response and nothing from `supabase.co`; the customer menu still works offline.

## Phase 6. Tests and security review

| Layer | Tests |
|---|---|
| Unit (`node --test`) | `requireUser`/`requireSuperAdmin` with locally signed ES256 tokens and a fake JWKS: missing token, bad signature, wrong `iss`/`aud`, expired, anonymous, role `user`, role `super_admin`, `aal1` vs `aal2`, Supabase down → 503, cross-origin POST → 403. Error bodies match the contracts |
| RLS (PGlite or Supabase CLI) | The phase-1 checks: own row only, no role change, no insert/delete, trigger creates `user`, anon sees nothing |
| Functions | Every console Function: 401/403/200 matrix; `GET /api/availability` public; background job writes `unauthorized` |
| E2E (Playwright, `scripts/serve.mjs` with a **mocked Supabase**: fake `/auth/v1/*`, JWKS, `/rest/v1/profiles`) | Sign up → confirm link → console; log in/out; forgot → reset → new password works; Google button navigates to the fake authorize URL and the `?code=` return signs in; `user` sees "no access"; super_admin chats, proposes, approves (with fake `aal2`); no `/api/*` or Supabase response cached by the service worker |
| Accessibility (axe + manual) | Every auth screen: WCAG 2.2 AA, labels, focus order, error announcements, 200% text, target size |

Security review by **`security-engineer`**: token handling, the `/rest/v1/profiles` call, fail-closed paths, CSP, the SQL (privileges, triggers, `search_path`), redirect allow list, open registration, logout-before-`exp` risk, and a `git grep` for secrets.

Acceptance: all green in CI (`npm run check`), security-engineer sign-off with no open high findings.

## Phase 7. Setup docs, first `super_admin`, rollout and rollback

Steps:

1. Write `docs/setup.md` on the branch: phase 0 steps, env vars table, SQL migration, email templates, MFA recovery.
2. Deploy with the new env vars in place (old ones still set but unused).
3. **First `super_admin`:** the owner signs up on `/console/` (or with Google), confirms, sees "no access", then runs in the Supabase SQL editor: `update public.profiles set role = 'super_admin' where id = (select id from auth.users where email = '<owner email>');` Signs in again (or refreshes) → console opens. No bootstrap endpoint exists.
4. If D11 is confirmed: enroll TOTP, approve a harmless test change, check the commit and deploy.
5. Remove `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH`, `SESSION_SECRET` from Netlify. Revoke the legacy JWT secret and disable legacy API keys after the wait in phase 0.
6. Merge the dev branch to `main` (per D1 this deploys).

Rollback:

- App: Netlify "Publish deploy" on the previous build, or `git revert` the merge. The old design needs its three env vars back, so keep their values in the owner's password manager until a week after cut-over.
- Access: demote any account with one SQL `update` (takes effect on the next request). Lost TOTP device: delete the factor in the dashboard.
- Supabase outage or paused project: console shows "Sign-in is unavailable" (503); the customer menu is unaffected. Resume the project in the dashboard.

## Sources

All accessed 2026-12-09: Supabase API keys https://supabase.com/docs/guides/getting-started/api-keys · JWT signing keys https://supabase.com/docs/guides/auth/signing-keys · `getClaims` https://supabase.com/docs/reference/javascript/auth-getclaims · server package https://supabase.com/docs/reference/server/introduction · passwords https://supabase.com/docs/guides/auth/passwords · Google https://supabase.com/docs/guides/auth/social-sign-in/auth-google · redirect URLs https://supabase.com/docs/guides/auth/redirect-urls · SMTP https://supabase.com/docs/guides/auth/auth-smtp · user data https://supabase.com/docs/guides/auth/managing-user-data · RLS https://supabase.com/docs/guides/database/postgres/row-level-security · MFA https://supabase.com/docs/guides/auth/auth-mfa · project pausing https://supabase.com/docs/guides/platform/free-project-pausing · PostgreSQL REVOKE https://www.postgresql.org/docs/current/sql-revoke.html
