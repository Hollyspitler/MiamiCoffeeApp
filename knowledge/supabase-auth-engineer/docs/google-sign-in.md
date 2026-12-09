# Continue with Google (D8)

Sources (accessed 2026-12-09):
- Supabase, Login with Google: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- Google, Sign in with Google branding guidelines: https://developers.google.com/identity/branding-guidelines
- Google, brand verification: https://support.google.com/cloud/answer/13463073

## Supabase side

- Call: `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '<site>/console/' } })`. In the browser it navigates to `https://<ref>.supabase.co/auth/v1/authorize?provider=google...`, then Google, then back through `https://<ref>.supabase.co/auth/v1/callback` to `redirectTo`. With PKCE the app gets `?code=`, which the client exchanges (automatically with `detectSessionInUrl: true`). Tested shape: examples/03-auth-flow-calls.test.mjs.
- Dashboard: Authentication > Providers > Google: enable, paste the Google **Client ID** and **Client Secret**. The Google client secret lives only in the Supabase dashboard (never in the repo or Netlify). It is Google's secret, not a Supabase key.
- `provider_token` / refresh token (`access_type: 'offline', prompt: 'consent'`) are only for calling Google APIs. We don't need them for login.

## Google Cloud side

1. Google Auth Platform: set **Audience** (external), **Data Access (Scopes)**: `openid` (add manually), `.../auth/userinfo.email` and `.../auth/userinfo.profile` (default). More/sensitive scopes trigger a long verification.
2. **Clients** > create OAuth client ID, type **Web application**:
   - Authorized JavaScript origins: the production origin (e.g. `https://menu.example.com`); `http://localhost:<port>` only while developing, remove for production.
   - Authorized redirect URIs: the callback shown on the Supabase Google provider page (`https://<ref>.supabase.co/auth/v1/callback`).
3. **Branding** (+ Verification): app name, logo, privacy policy and terms links. Brand verification "may take a few business days". With only non-sensitive scopes, full app verification is not needed, but showing the name/logo needs brand verification.
4. Without a Supabase custom domain users see `<project-id>.supabase.co` on the consent screen, which "does not inspire trust" (Supabase suggests `auth.example.com`; cost **to verify**).

## Button rules (Google)

- Text: "Sign in with Google", "Sign up with Google" or "Continue with Google" (localized allowed; Spanish "Continuar con Google").
- Standard-color "G" logo on white, unchanged. Light: fill #FFFFFF, stroke #747775; dark: fill #131314, stroke #8E918F; Google Sans Medium 14/20; padding 12px left, 10px after logo, 12px right. Prefer Google's pre-approved SVG assets (self-hosted, so CSP stays `'self'`).
- At least as prominent as other third-party sign-in options.
- We use our own button calling `signInWithOAuth`, not Google's GSI/One Tap script (that would add a third-party script to the CSP).
