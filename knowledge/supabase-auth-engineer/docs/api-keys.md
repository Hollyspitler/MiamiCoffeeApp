# API keys: publishable vs secret (D10)

Sources (accessed 2026-12-09):
- Supabase, API keys: https://supabase.com/docs/guides/getting-started/api-keys
- Supabase, JWT signing keys: https://supabase.com/docs/guides/auth/signing-keys

## Facts

| Key | Format | Postgres role | Where |
|---|---|---|---|
| Publishable | `sb_publishable_...` | `anon`, or `authenticated` when a user's JWT is attached | "Safe to expose online: web page, mobile or desktop app, GitHub actions, CLIs, source code" |
| Secret | `sb_secret_...` | `service_role` (has `BYPASSRLS`) | Backend only. "A leaked secret key exposes all of your project's data" |
| `anon` / `service_role` (legacy) | long-lived JWTs starting `eyJ` | same as above | Deprecated "in early 2027". Creating new keys does not revoke them: disable them in Settings > API Keys |

- "Write your Row Level Security policies for the `anon` and `authenticated` roles. Policies never apply to a secret key."
- Grants are checked before RLS: a missing grant is a permission error; a policy that matches nothing is an empty result.
- A secret key sent from a browser gets HTTP 401 (Supabase matches on `User-Agent`), but an attacker can still use it from other tools.
- "A project doesn't need any secret keys if nothing uses them."
- The publishable key does **not** protect against reverse engineering, the network inspector, CSRF, XSS, phishing or MITM. RLS on every table is the protection.
- Publishable/secret keys are not JWTs: send them in the `apikey` header. They are independent of the JWT signing key and rotate separately.
- Never: a secret key in a web page, source code, chat, email, URL or log.

## What this means for us

- Env vars: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` only. Both are public values (shipped to the browser, injected at build). Never ask for, store or use `sb_secret_...`, `service_role` or the legacy JWT secret, anywhere (D10).
- Consequence: anything that needs the secret key is out of scope: `auth.admin.*`, setting `app_metadata`, IP forwarding (`Sb-Forwarded-For`), Edge Functions with `withSupabase({ auth: 'secret' })`. Roles therefore live in `public.profiles` (D9), changed only in the SQL editor.
