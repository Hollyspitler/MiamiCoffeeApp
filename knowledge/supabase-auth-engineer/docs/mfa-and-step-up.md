# MFA (TOTP), aal2 and step-up at Approve (D11, proposed)

Sources (accessed 2026-12-09):
- Supabase Auth MFA: https://supabase.com/docs/guides/auth/auth-mfa
- mfa.enroll / getAuthenticatorAssuranceLevel: https://supabase.com/docs/reference/javascript/auth-mfa-enroll, https://supabase.com/docs/reference/javascript/auth-mfa-getauthenticatorassurancelevel
- reauthenticate: https://supabase.com/docs/reference/javascript/auth-reauthenticate
- Rate limits: https://supabase.com/docs/guides/auth/rate-limits

## Facts

- Factors: App Authenticator (TOTP) and phone. Levels: **`aal1`** = conventional sign-in ("email+password, magic link, one-time password, phone auth or social sign-in"); **`aal2`** = also verified a second factor. In the JWT `aal` claim; no claim = `aal1`.
- Flows: enroll (`mfa.enroll({ factorType: 'totp', friendlyName })` → QR code / secret / uri, then challenge + verify), challenge at sign-in (`mfa.challenge({ factorId })` + `mfa.verify(...)` or `mfa.challengeAndVerify`), unenroll (`mfa.unenroll({ factorId })`, only from an `aal2` session), check with `mfa.getAuthenticatorAssuranceLevel()` → `{ currentLevel, nextLevel, currentAuthenticationMethods }`.
- Verifying a new factor logs out the user's other sessions. After unenroll, `aal2` drops to `aal1` only at the next refresh unless `refreshSession()`.
- "Adding MFA to your app's UI does not in-and-of-itself offer a higher level of security": enforce it server-side. Restrictive RLS: `create policy ... as restrictive to authenticated using ((select auth.jwt()->>'aal') = 'aal2');`. For other APIs: verify the JWT, read `aal`. Docs recommend sending users to the factor screen rather than a bare 401/403.
- `amr` claim: `[{ method, timestamp }]`, most recent first; methods include `oauth`, `password`, `otp`, `totp`. Can support "recently signed in" rules.
- MFA challenge/verify rate limit: 15 requests/min per IP, bursts 30, not customizable.
- `reauthenticate()` sends a nonce to the email/phone and is "used together with `updateUser()` when a user's password needs to be updated". It produces no claim our Functions can check, so it is not a general step-up.

## Recommendation (D11, proposed, owner to confirm)

- Every `super_admin` enrolls TOTP. The console asks for the 6-digit code after sign-in (and before Approve if the session is still `aal1`).
- `agents-approve` requires `aal === 'aal2'` (`requireSuperAdmin(req, { aal2: true })` → 403 `mfa_required`, tested in examples/02). Same for Google and password users.
- Alternatives considered: recent sign-in via `amr[0].timestamp` (weaker: a stolen Google session passes; `iat` changes on refresh, never use it); `reauthenticate()` nonce (email users only, no checkable claim). Rejected as primary.
- Lost device: the owner removes the factor (dashboard or SQL; exact path **to verify**) and the person re-enrolls. TOTP pricing/plan **to verify**.
