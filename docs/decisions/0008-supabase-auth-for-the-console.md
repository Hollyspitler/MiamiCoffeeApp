# 0008. Supabase Auth for the Agent Console (email + password and Google)

Date: 2026-12-09 · Status: **accepted** (owner request, 2026-12-09) · Supersedes: [0006](0006-shared-staff-password-owner-passphrase.md) · Deciders: owner, software-architect, security-engineer, supabase-auth-engineer

## Context

- 0006 used one shared staff password and an owner passphrase. That can't be revoked per person and leaves no per-person audit trail.
- The owner asked for real accounts: sign up, log in, log out and forgot password with **email + password**, plus **Continue with Google**.
- Customers never sign in (0004). Only the Agent Console at `/console/` needs auth.
- Invariant: static files + Netlify Functions, **no other servers we run**. The Free plan has no header-based basic auth (0002).

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. **Supabase Auth** (hosted) | Email + password with confirmation, password reset, Google OAuth and TOTP MFA in one managed service. Works from a static page with the public project URL + publishable key. Asymmetric JWTs can be verified in our Functions without a secret | A new external service and account. Free projects pause after low activity for 7 days. The built-in email sender is test-only |
| B. Netlify Identity | Same platform as hosting | Netlify announced plans to deprecate Identity alongside an Auth0 extension, then revised them (https://www.netlify.com/blog/auth0-extension-identity-changes/, accessed 2026-12-09). Unclear long-term footing; not what the owner asked for |
| C. Auth0 (or another hosted IdP) | Mature, rich features | Another vendor and dashboard for a one-shop app; not what the owner asked for |
| D. Custom auth in Functions (extend 0006 with per-user hashes in Blobs) | No new vendor | We'd own password storage, reset emails, Google OAuth, lockout and MFA. Most security risk, most code |

## Decision

**Option A, Supabase Auth.**

- **Email + password:** `signUp` with email confirmation on, `signInWithPassword`, `signOut({ scope: 'local' })`, forgot password → `resetPasswordForEmail` → reset link → `updateUser({ password })`.
- **Google:** `supabase.auth.signInWithOAuth({ provider: 'google' })`, PKCE (`flowType: 'pkce'` set explicitly; client-only JS defaults to the implicit flow). Google returns to `https://<project>.supabase.co/auth/v1/callback`, which returns to `/console/`.
- Auth calls go **browser → Supabase directly**, never through our Functions (so Supabase's per-IP auth rate limits apply per person).
- Retired: the shared staff password, the owner passphrase, `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH`, the `__Host-mcc_session` cookie, `/api/staff/login` and `/api/staff/logout`. `SESSION_SECRET` is renamed `PROPOSAL_SIGNING_SECRET` (0010).
- Roles: 0009. Keys and server checks: 0010. Step-up at Approve: 0011 (proposed).

## How it fits "no other servers"

Supabase Auth is a **managed external service, like the Claude, GitHub and USDA APIs**: we run no server and no database process. We do use one table in Supabase's Postgres (`public.profiles`, 0009) as the role store. That is a deliberate, recorded exception to invariant 1 "no database": auth data only, never the menu. `data/menu.json` stays the single source of truth and Netlify Blobs stays the operational store. Invariant 2 ("the browser talks only to our origin") becomes "our origin **plus the Supabase project origin**, from the console only".

## Consequences

- Good: per-person accounts, revocable by changing one row; Google sign-in; password reset handled by Supabase; MFA available for 0011; no password hashes in our env vars.
- Bad / risks:
  - **Custom SMTP is a launch blocker.** The built-in sender allows 2 emails per hour, only to the org's team addresses, no SLA, "not meant for production use" (https://supabase.com/docs/guides/auth/auth-smtp, accessed 2026-12-09).
  - **Free projects pause** after low database activity over 7 days; paid projects don't (https://supabase.com/docs/guides/platform/free-project-pausing, accessed 2026-12-09). If paused, the console can't sign in; the customer menu is unaffected.
  - The session lives in browser `localStorage` (supabase-js default; HttpOnly cookies only suit server-rendered apps — https://supabase.com/docs/guides/auth/sessions, accessed 2026-12-09). XSS would mean token theft, so CSP stays strict (`script-src 'self'`, supabase-js vendored).
  - Sign-out doesn't revoke an already-issued access token before `exp` (default 1 hour) (same URL). Mitigated by the per-request role read (0010) and the short expiry.
  - With PKCE, a `?code=` link works only in the same browser that started the flow, and the code lasts 5 minutes (https://supabase.com/docs/guides/auth/sessions/pkce-flow, accessed 2026-12-09). Email links therefore use the `token_hash` + `verifyOtp` pattern (docs/03).
- Follow-ups: docs/build-plan.md phases 0–7; open questions in docs/README.md.

## Links

docs/README.md (D8) · docs/03-architecture.md (Supabase Auth) · docs/build-plan.md
- Password auth: https://supabase.com/docs/guides/auth/passwords (accessed 2026-12-09)
- Google sign-in: https://supabase.com/docs/guides/auth/social-sign-in/auth-google (accessed 2026-12-09)
- PKCE flow: https://supabase.com/docs/guides/auth/sessions/pkce-flow (accessed 2026-12-09)
- Sessions: https://supabase.com/docs/guides/auth/sessions (accessed 2026-12-09)
