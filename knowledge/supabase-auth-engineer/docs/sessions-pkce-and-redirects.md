# Sessions, PKCE and redirect URLs

Sources (accessed 2026-12-09):
- User sessions: https://supabase.com/docs/guides/auth/sessions
- PKCE flow: https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- signOut: https://supabase.com/docs/reference/javascript/auth-signout

## Sessions

- A session = a short-lived access token (JWT, "usually between 5 minutes and 1 hour", default 1 h) + a refresh token that never expires but can be used once (10 s reuse interval; reuse outside the exceptions revokes the whole session).
- `autoRefreshToken` defaults to true; refresh pauses while the tab is hidden. Listen for `TOKEN_REFRESHED`; `refreshSession()` forces one.
- Time-boxed sessions, inactivity timeout, single session per user: **Pro Plan and up**, enforced at the next refresh.
- Expiry: keep the default 1 h. Below 5 min is discouraged (clock skew, load).
- A token keeps working until `exp` after sign-out; check `session_id` in `auth.sessions` only for the most sensitive actions.
- HttpOnly cookies are only practical for server-rendered apps; a browser JS app keeps tokens in JS-readable storage (localStorage by default; `auth.storage` can be `sessionStorage`). XSS = token theft, so the CSP matters.
- `signOut()` default scope is `global` (all devices). Normal button: `signOut({ scope: 'local' })`.

## PKCE

- "The `code` parameter ... can be exchanged for an access token by calling `exchangeCodeForSession(code)`"; with `detectSessionInUrl: true` the client does it automatically.
- The code is valid **5 minutes**, usable **once**.
- The code verifier is stored locally, so "the code exchange must be initiated on the same browser and device where the flow was started". Two flows at once in one browser overwrite each other's verifier (`experimental.appendPkceFlowIdToRedirects` separates them).
- For email links (confirm, reset) use the `token_hash` + `verifyOtp` template so they work on any device (password-auth.md).

## Redirect URLs

- **Site URL** = default redirect when no `redirectTo`; "critical for email confirmations and password resets". Change it from `http://localhost:3000` to production.
- `redirectTo` must match the **Redirect URLs** allow list (Authentication > URL Configuration).
- Wildcards: `*` (non-separator chars), `**` (anything), `?` (one char); separators are `.` and `/`. For production "we recommend setting the exact redirect URL path".
- Netlify example from the docs: Site URL = official URL; extra: `http://localhost:3000/**`, `https://**--my_org.netlify.app/**` (deploy previews).
- With `redirectTo`, email templates may need `{{ .RedirectTo }}` instead of `{{ .SiteURL }}`.
- On failure the user still lands on the redirect URL with `error_code` / `error_description` in the fragment: show a friendly message, never echo it as HTML.

## Our settings

- Site URL: `https://<production site>/console/`.
- Redirect URLs (exact): `https://<production site>/console/`, `https://<production site>/console/reset/`. Deploy previews (`https://deploy-preview-*--<site>.netlify.app/**`) and localhost only if the owner wants to test sign-in there.
