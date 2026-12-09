---
name: secrets-and-sessions
description: "Keep secrets in Netlify environment variables, hash the owner passphrase, issue and verify signed HttpOnly SameSite=Strict session cookies, check Origin, sign proposals with HMAC and set the Content-Security-Policy for the Miami Coffee Co. app. Use for owner sign-in, any secret, headers, or anything in netlify/functions/_lib/session."
---

# Secrets and sessions

## Secrets

| Name | Use |
|---|---|
| `ANTHROPIC_API_KEY` | Claude calls (dedicated key, spend limit) |
| `GITHUB_TOKEN` | Approve commits (Production only) |
| `SESSION_SECRET` | HMAC for cookies and proposals (≥ 32 random bytes) |
| `OWNER_PASSPHRASE_HASH` | `scrypt$N$r$p$salt$hash`, never the passphrase itself |
| `OPEN_METEO_API_KEY` | Only if the commercial plan is chosen |

On the Free plan (D2), all of these reach the build too. The build must never print env values. Never put them in `netlify.toml`, the repo, logs or responses.

## Owner sign-in

- `POST /api/auth/login {passphrase}` → `crypto.scrypt` + `timingSafeEqual`. On success set `__Host-mcc_session=<b64(payload)>.<b64(hmac)>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`. Payload `{ sid, exp }`.
- Every owner route: verify the HMAC, the 12 h absolute and 1 h idle timeouts (OWASP: enforce both server-side), and check `Origin` equals the site origin on POST. Otherwise 401/403.
- **Approve needs the passphrase again** (step-up).
- Rate limiting needs a store. Until one is chosen, rely on a long passphrase and the slow hash, and flag it.
- Panic button: rotate `SESSION_SECRET`. That logs everyone out and voids pending proposals.

## Proposal signing

`sig = HMAC-SHA256(SESSION_SECRET, canonicalJSON({id, agent, summary, baseSha, files, exp}))`, where canonicalJSON sorts keys **at every level**. Don't use `JSON.stringify(o, Object.keys(o).sort())`: its key list also filters nested objects and silently drops `files[].content` from the signature. Verify with `timingSafeEqual`. `exp` is 30 minutes.

## Headers

CSP `default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'`, plus `nosniff`, `strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`. No `unsafe-inline`.
