# Setup checklist (Supabase + Google + Netlify) and CSP

Compiled 2026-12-09 from the notes in this folder (each step cites its note). Owner does the dashboard steps; nothing here needs a Supabase secret key.

## Supabase dashboard

1. Create the project. Settings > API Keys: copy the **Project URL** and the **publishable key** (`sb_publishable_...`) into Netlify env vars `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`. Don't copy any secret key (api-keys.md).
2. Settings > JWT signing keys: "Migrate JWT secret" → "Rotate keys" to an **ES256** key. After ≥ 1 h 15 min, revoke the legacy secret and disable the legacy `anon`/`service_role` keys (token-verification.md).
3. SQL Editor: run `knowledge/supabase-auth-engineer/examples/profiles.sql` (or its copy in the app repo). Check the Security Advisor (profiles-trigger-and-rls.md).
4. Authentication > Providers > Email: on, "Confirm email" on. Password min length ≥ 8 (12 suggested) + character classes (password-auth.md).
5. Authentication > Providers > Google: enable, paste Google Client ID + Client Secret (google-sign-in.md).
6. Authentication > URL Configuration: Site URL `https://<site>/console/`; Redirect URLs exactly `https://<site>/console/` and `https://<site>/console/reset/` (sessions-pkce-and-redirects.md).
7. Authentication > Email templates: confirm signup + reset password use the `token_hash` link (password-auth.md).
8. Authentication > SMTP: custom SMTP (launch blocker) (rate-limits-and-smtp.md).
9. Authentication > Multi-Factor: TOTP enabled (D11) (mfa-and-step-up.md).
10. Owner signs up in the app, confirms, then SQL Editor: promote to `super_admin` (profiles-trigger-and-rls.md).

## Google Cloud

Web OAuth client; JS origin = production origin; redirect URI = `https://<ref>.supabase.co/auth/v1/callback`; scopes `openid`, email, profile; Branding + brand verification (google-sign-in.md).

## CSP (Netlify headers)

No official Supabase CSP page exists (**to verify** in a browser). From the endpoints supabase-js calls:
- `connect-src 'self' https://<ref>.supabase.co` (Auth `/auth/v1`, REST `/rest/v1`). Add `wss://<ref>.supabase.co` only if Realtime is ever used.
- `script-src 'self'`: supabase-js vendored into `public/vendor/` (supabase-js-auth-reference.md). No Google script: the Google button is ours and `signInWithOAuth` is a top-level navigation (no `frame-src` / `form-action` needed for it).
- Keep `frame-ancestors 'none'`, no `'unsafe-inline'`: tokens are in JS-readable storage, so XSS = account takeover.
- If CAPTCHA is added: its script and frame hosts (**to verify**).
