# supabase-js v2 auth reference (the calls we use)

Sources (accessed 2026-12-09):
- JavaScript reference (introduction, initializing, auth methods): https://supabase.com/docs/reference/javascript/introduction
- Individual pages: https://supabase.com/docs/reference/javascript/auth-signup, auth-signinwithpassword, auth-signinwithoauth, auth-signout, auth-resetpasswordforemail, auth-updateuser, auth-getclaims, auth-getuser, auth-getsession, auth-onauthstatechange (all under https://supabase.com/docs/reference/javascript/)
- Checked against the installed package `@supabase/supabase-js` 2.120.0 (knowledge/node_modules) on 2026-12-09.

## Client

```js
// Browser (console pages). Publishable key only.
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: 'pkce', detectSessionInUrl: true /* persistSession and autoRefreshToken default true */ },
})
// Server (Netlify Function): no session, no refresh, no URL parsing.
createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
```

- Default `flowType` is `'implicit'` (seen in the package source and the passwords guide). Always set `'pkce'`.
- Install without a bundler: the docs show a CDN `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2">`. We vendor instead (CSP `script-src 'self'`). In 2.120.0 the package ships `dist/umd/supabase.js`, a self-contained classic script that defines a global `supabase`; `dist/index.mjs` is **not** self-contained (it imports `@supabase/auth-js` etc. by bare name), so an ESM file for `public/vendor/` must be bundled at build time (e.g. esbuild) or the UMD file is used as a classic script. Supabase documents no official ESM file path (**to verify** at build time).

## Methods

| Call | Does | Notes |
|---|---|---|
| `auth.signUp({ email, password, options: { emailRedirectTo, data } })` | `POST /auth/v1/signup` | `data` goes to `user_metadata` (user-editable: never use for authorization) |
| `auth.signInWithPassword({ email, password })` | `POST /auth/v1/token?grant_type=password` | Generic error |
| `auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect } })` | Builds `/auth/v1/authorize?provider=google&redirect_to=...&code_challenge=...&code_challenge_method=s256` | Browser navigates; `skipBrowserRedirect: true` returns `data.url` only |
| `auth.signOut({ scope })` | `POST /auth/v1/logout?scope=` | Default scope **`global`** = every device. Use `{ scope: 'local' }` for the normal button |
| `auth.resetPasswordForEmail(email, { redirectTo })` | `POST /auth/v1/recover?redirect_to=` | Doesn't reveal if the account exists |
| `auth.updateUser({ password })` | `PUT /auth/v1/user` | After `PASSWORD_RECOVERY` |
| `auth.getClaims(jwt?)` | Verifies the JWT locally against the JWKS when the project has asymmetric keys; otherwise asks Auth | See token-verification.md |
| `auth.getUser(jwt?)` | `GET /auth/v1/user`, always a network call, authentic | Server fallback |
| `auth.getSession()` | Reads storage | On a server its user "must not be trusted" |
| `auth.onAuthStateChange((event, session) => ...)` | Events `INITIAL_SESSION`, `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`, `USER_UPDATED`, `PASSWORD_RECOVERY` | Use the session's `access_token` as the Bearer for our Functions; refresh it on `TOKEN_REFRESHED` |
| `auth.mfa.enroll / challenge / verify / getAuthenticatorAssuranceLevel` | TOTP | mfa-and-step-up.md |

Endpoints and PKCE parameters above were observed with a fake fetch in examples/03-auth-flow-calls.test.mjs.

## Server helpers

- `@supabase/server` (`verifyAuth` + `createContextClient`, Node 22+) is Supabase's stateless server option for "Auth arrives per request in headers" (https://supabase.com/docs/reference/server/introduction, https://supabase.com/docs/guides/auth/choosing-a-server-package). Its env-var format outside Supabase's runtime is **to verify**, so v1 uses `getClaims` + a plain REST fetch (examples/lib/require-super-admin.mjs).
- Setting `global.headers.Authorization` on a supabase-js client "is no longer recommended" (https://supabase.com/docs/guides/auth/jwts). If a supabase-js data client is needed, `accessToken: async () => token` works (then `supabase.auth.*` is disabled on that client).
