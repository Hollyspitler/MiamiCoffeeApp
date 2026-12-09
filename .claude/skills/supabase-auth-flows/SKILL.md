---
name: supabase-auth-flows
description: "Build and review the Agent Console's Supabase Auth flows in the browser (D8): sign up with email confirmation, log in, log out (scope local), forgot password → reset link → set new password, and Continue with Google via signInWithOAuth with PKCE; the supabase-js client settings, vendoring without a bundler, Site URL and redirect allow list, Google Cloud client and branding, custom SMTP, and the CSP changes. Use for any console sign-in screen, auth email, redirect URL or Supabase/Google dashboard setting."
---

# Supabase Auth flows (browser, D8)

Sources: `docs/04-agent-console-and-security.md` §4.4 and `knowledge/supabase-auth-engineer/docs/` (password-auth, google-sign-in, sessions-pkce-and-redirects, rate-limits-and-smtp, setup-checklist-and-csp). Tested calls: `knowledge/supabase-auth-engineer/examples/03-auth-flow-calls.test.mjs`.

## Client (publishable key only)

```js
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: true },   // PKCE is opt-in: the JS default is implicit
})
```

- Vendor supabase-js into `public/vendor/` at build (pinned in `package-lock.json`): CSP stays `script-src 'self'`. The package's `dist/index.mjs` has bare imports, so bundle it (or use the self-contained `dist/umd/supabase.js`). No CDN at runtime.
- All Auth calls go **browser → Supabase** directly, never through a Function (per-IP limits; IP forwarding would need a secret key).

## Flows

| Flow | Call | Rules |
|---|---|---|
| Sign up | `signUp({ email, password, options: { emailRedirectTo: '<site>/console/' } })` | "Confirm email" on: no session until confirmed. Same message whether or not the email exists |
| Log in | `signInWithPassword({ email, password })` | One generic error |
| Continue with Google | `signInWithOAuth({ provider: 'google', options: { redirectTo: '<site>/console/' } })` | Our own button, Google branding rules ("Continue with Google", standard G, self-hosted SVG) |
| Forgot password | `resetPasswordForEmail(email, { redirectTo: '<site>/console/reset/' })` | Never reveals if the account exists; 60 s per user |
| Set new password | on `PASSWORD_RECOVERY` → `updateUser({ password })` | Min length ≥ 8 (12 suggested) |
| Log out | `signOut({ scope: 'local' })` | Default scope is `global` (every device); offer "Sign out everywhere" separately |

- Email templates (confirm, reset) use the `token_hash` + `verifyOtp({ token_hash, type })` link, because a PKCE `?code=` only works in the browser that started the flow (5 min, once).
- After sign-in, call `GET /api/me` with `Authorization: Bearer <session.access_token>`; show the console only for `super_admin`, otherwise "You don't have access to the Agent Console". The UI never decides access; every Function checks again (`supabase-token-verification`).
- Send the current access token on every console call; refresh it on `TOKEN_REFRESHED`; on 401 refresh once and retry, then show sign-in.
- Never put a token, email or Auth error text into `innerHTML`.

## Dashboard (owner does it; see setup-checklist-and-csp.md)

Site URL `https://<site>/console/`; Redirect URLs exactly `/console/` and `/console/reset/` (previews only if wanted). Google provider: Client ID + Client Secret from a Google **Web application** client whose redirect URI is `https://<ref>.supabase.co/auth/v1/callback`; scopes `openid`, email, profile; brand verification. **Custom SMTP is a launch blocker**: the built-in sender is 2 emails/hour and team addresses only. CSP: `connect-src 'self' https://<ref>.supabase.co`.

## Never

A Supabase secret key, a third-party auth script, authorization based on `user_metadata`, or proxying sign-in through Functions.
