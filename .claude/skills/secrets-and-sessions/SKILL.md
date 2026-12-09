---
name: secrets-and-sessions
description: "Keep secrets in Netlify env vars, hash the shared staff password and the owner passphrase with scrypt, sign HttpOnly SameSite=Strict __Host- session cookies with staff and owner roles, enforce timeouts, check Origin, step up to the owner passphrase at Approve, sign proposals with canonical JSON HMAC, and set CSP. Use for auth, sessions, secrets, headers and proposal signing."
---

# Secrets and sessions

Source: `docs/04` "Security" (D6: shared staff password, only the owner approves).

## Secrets (env vars, read only in Functions)

`ANTHROPIC_API_KEY` · `GITHUB_TOKEN` (Production only) · `USDA_FDC_API_KEY` · `SESSION_SECRET` (≥ 32 random bytes) · `STAFF_PASSWORD_HASH` · `OWNER_PASSPHRASE_HASH` · `CLAUDE_MODEL` (not secret). On Free (D2) they reach the build too, so the build never prints env values. Never in `netlify.toml`, the repo, logs or responses.

## Sign-in

- `POST /api/staff/login { name, password }` → scrypt (N=2^17, r=8, p=1) + `timingSafeEqual` against `STAFF_PASSWORD_HASH` → role `staff`. The owner passphrase → role `owner`. Rate-limited (code-based rule).
- Cookie `__Host-mcc_session` = `<b64url(payload)>.<b64url(hmac)>`; `Secure; HttpOnly; SameSite=Strict; Path=/`. Payload `{ sid (≥128-bit), role, name, started, seen }`.
- Every staff route verifies the HMAC, **12 h absolute and 1 h idle** timeouts (server-side), and `Origin` on POST. Otherwise 401/403.
- **Approve needs the owner passphrase again** (step-up), even in an owner session.
- Staff `name` is self-reported. Rotate the staff password when someone leaves. Rotating `SESSION_SECRET` signs everyone out and voids pending proposals.

## Proposal signing

`sig = HMAC-SHA256(SESSION_SECRET, canonicalJSON({ id, agent, requestedBy, summary, baseSha, files, exp }))`, canonicalJSON sorting keys **at every level**. Don't use `JSON.stringify(o, Object.keys(o).sort())`: its key list also filters nested objects and silently drops `files[].content`. Verify with `timingSafeEqual`. `exp` 30 minutes.

## Headers

CSP `default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'`, plus `nosniff`, `strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`. No `unsafe-inline`. Functions set their own headers.
