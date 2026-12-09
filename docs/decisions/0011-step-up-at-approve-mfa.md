# 0011. Step-up at Approve: TOTP MFA (`aal2`)

Date: 2026-12-09 · Status: **proposed** (owner to confirm) · Deciders: owner, security-engineer, software-architect, supabase-auth-engineer

## Context

Under 0006 the owner re-typed a passphrase at Approve, because Approve commits to `main` and deploys (0001). That passphrase is retired (0008). A Google user has no password to re-type, so "enter your password again" can't be the step-up for everyone.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. **TOTP MFA for `super_admin`; Approve requires `aal: "aal2"` on the access token** | Same for Google and password users. `aal2` means a second factor (authenticator app) was verified; the `aal` claim is in the JWT (https://supabase.com/docs/guides/auth/auth-mfa, accessed 2026-12-09). Protects against a stolen password or Google account | Owner must set up an authenticator app. Lost device → reset by SQL in the dashboard. Verifying a factor logs out the user's other sessions. Whether TOTP is free on every plan is unconfirmed |
| B. **Recent sign-in** check: `amr[0].timestamp` within N minutes (re-sign-in with Google or password before approving) | No extra app | Weaker: a stolen Google session passes. Whether a token refresh adds an `amr` entry that masks the sign-in time is unconfirmed. `iat` changes on every refresh, so it can't be used |
| C. `reauthenticate()` nonce (email users only) | Built in | Made for password changes: the nonce is consumed by `updateUser({ password, nonce })` and produces no claim our server can check (https://supabase.com/docs/reference/javascript/auth-reauthenticate, accessed 2026-12-09). Doesn't work for Google users. Depends on email delivery. **Unsuitable** |

## Proposed decision

**Option A.** `super_admin` must enroll TOTP. The console asks for the 6-digit code (`mfa.challengeAndVerify`) to reach `aal2` before Approve (or at sign-in). `agents-approve` requires `aal === "aal2"` after `requireSuperAdmin`; otherwise 403 `{ "code": "mfa_required" }` and the console shows the code prompt. Optionally also require `amr` to show `totp` within the last 12 hours (security-engineer to decide).

## Consequences

- Good: one step-up that works for every sign-in method; a stronger console overall.
- Bad: the owner must keep an authenticator app; recovery is a manual SQL step (documented in setup, phase 7).
- MFA challenge/verify is rate-limited at 15 requests per minute per IP (https://supabase.com/docs/guides/auth/rate-limits, accessed 2026-12-09).
- If the owner declines: fall back to Option B, recorded as a new ADR.

## Links

docs/README.md (D11) · docs/build-plan.md phase 4 · 0001, 0006
