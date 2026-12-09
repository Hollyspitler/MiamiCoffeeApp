# Email + password: sign up, log in, forgot/reset (D8)

Sources (accessed 2026-12-09):
- Password-based Auth: https://supabase.com/docs/guides/auth/passwords
- signUp: https://supabase.com/docs/reference/javascript/auth-signup
- signInWithPassword: https://supabase.com/docs/reference/javascript/auth-signinwithpassword
- resetPasswordForEmail: https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail
- Password security: https://supabase.com/docs/guides/auth/password-security

## Facts

- Email auth is on by default. "Confirm email" is **on by default on hosted projects**.
- Flows: implicit or PKCE. "If you're using client-only code, the default flow depends upon the client library. The implicit flow is the default in JavaScript". Set `flowType: 'pkce'` explicitly.
- Sign up: `signUp({ email, password, options: { emailRedirectTo } })`. With confirm on, `user` is returned and `session` is null. `emailRedirectTo` must be on the Redirect URLs allow list; without it the user goes to the Site URL.
- Log in: `signInWithPassword({ email, password })`. The error doesn't say whether the account exists.
- Forgot password: `resetPasswordForEmail(email, { redirectTo })`. "To prevent user enumeration, `resetPasswordForEmail()` doesn't reveal whether an account exists"; no email is sent when there is no user. The user lands on the change-password page (a `PASSWORD_RECOVERY` event fires), which calls `updateUser({ password })`.
- `updateUser({ password, current_password })` is available in supabase-js v2.102.0+ if we want the old password too.
- PKCE email links: the docs' PKCE variant changes the email template to a `token_hash` link, e.g. `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=...`, and the page calls `verifyOtp({ token_hash, type })`. That works in any browser; a plain PKCE `?code=` link only works in the browser that started the flow (see sessions-pkce-and-redirects.md).
- Email sending: the built-in sender is 2 emails/hour and team-only (rate-limits-and-smtp.md). Custom SMTP is needed for production.
- Password strength: minimum length (under 8 "not recommended") and required character classes on any plan; leaked-password (HaveIBeenPwned) protection is Pro Plan and above. Passwords are hashed with bcrypt by Supabase.

## What this means for us

- Console pages: sign up, log in, "Forgot password?" → `/console/reset/` (the `redirectTo`), which calls `updateUser({ password })` once a recovery session exists. Same generic error text for every failed log in.
- Email templates (confirm signup, reset password) use the `token_hash` + `verifyOtp` pattern, so a link opened on another device still works (docs/04 §4.4).
- Set min length ≥ 8 (we suggest 12) and character classes in Auth settings.
