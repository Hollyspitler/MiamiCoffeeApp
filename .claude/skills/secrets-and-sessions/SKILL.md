---
name: secrets-and-sessions
description: "Keep server secrets in Netlify env vars (ANTHROPIC_API_KEY, GITHUB_TOKEN, USDA_FDC_API_KEY, PROPOSAL_SIGNING_SECRET), treat SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY as public config, never use a Supabase secret key, sign proposals with canonical-JSON HMAC, check Origin, and set CSP and security headers. Use for secrets, env vars, headers, CSP and proposal signing; for sign-in, roles and token checks use supabase-auth-flows, supabase-rls-and-roles and supabase-token-verification (D8–D10)."
---

# Secrets and sessions

Source: `docs/04-agent-console-and-security.md` §4.4 "Keys and secrets (D10)".

> **Superseded (D8–D10, 2026-12-09):** the shared staff password, the owner passphrase, `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH`, `SESSION_SECRET`, the scrypt hashes, the `__Host-mcc_session` cookie and `/api/staff/*` are **retired**. Sign-in is Supabase Auth (`supabase-auth-flows`), roles live in `public.profiles` (`supabase-rls-and-roles`), and every console Function checks the access token and role per request (`supabase-token-verification`). Step-up at Approve is TOTP `aal2` (D11, proposed), not a passphrase.

## Env vars

| Variable | Public? | Notes |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | **Yes** | Injected into the console at build and read by Functions. `sb_publishable_...` is "safe to expose online" |
| `PROPOSAL_SIGNING_SECRET` | No | HMAC key for proposals, ≥ 32 random bytes. Replaces `SESSION_SECRET`. Not a Supabase key; rotating it voids pending proposals only |
| `ANTHROPIC_API_KEY` · `GITHUB_TOKEN` (Production only) · `USDA_FDC_API_KEY` | No | Unchanged |
| `CLAUDE_MODEL` | No (not secret) | |

- **Never** a Supabase secret key (`sb_secret_...`), legacy `service_role` key or JWT secret: not in the browser, not in Netlify, not in the repo. If a task seems to need one, stop and hand off.
- On Free (D2) env vars reach the build too, so the build never prints env values. Never in `netlify.toml`, the repo, logs or responses.
- Never log `Authorization` headers, access/refresh tokens or email addresses. Log user id, path, verdict.

## Requests

- Every non-GET console request: `Origin` must equal the site origin, else 403 `cross_origin` (part of the gate in `supabase-token-verification`).
- The browser sends `Authorization: Bearer <Supabase access token>`; no auth cookies. Tokens live in JS-readable storage (localStorage by default; `sessionStorage` recommended for the console, owner to confirm), so XSS = token theft: CSP is the main defence.

## Proposal signing

`sig = HMAC-SHA256(PROPOSAL_SIGNING_SECRET, canonicalJSON({ id, agent, requestedBy (user id), summary, baseSha, files, exp }))`, canonicalJSON sorting keys **at every level**. Don't use `JSON.stringify(o, Object.keys(o).sort())`: its key list also filters nested objects and silently drops `files[].content`. Verify with `timingSafeEqual`. `exp` 30 minutes.

## Headers

CSP `default-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self' https://<ref>.supabase.co; frame-ancestors 'none'; base-uri 'self'`, plus `nosniff`, `strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`. supabase-js is vendored (no CDN). No `unsafe-inline`. Functions set their own headers (`Cache-Control: no-store` on auth responses).
