# Staff and owner sign-in: password storage and session cookies

Sources (checked 2026-12-09):
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Node.js crypto (scrypt, timingSafeEqual): https://nodejs.org/api/crypto.html

## Passphrase hashing (Password Storage Cheat Sheet)

- **Argon2id preferred**: at least m=19 MiB, t=2, p=1.
- **scrypt** when Argon2id isn't available: at least **N=2^17 (128 MiB), r=8, p=1**. Alternatives with the same strength: N=2^16/p=2, N=2^15/p=3, N=2^14/p=5, N=2^13/p=10.
- bcrypt only for legacy systems (work factor ≥ 10, 72-byte limit). PBKDF2-HMAC-SHA256 600,000 iterations only if FIPS is required.
- Unique random salt per password.

**Our choice:** Node's built-in `crypto.scrypt` (no dependency) with N=2^17, r=8, p=1. Node's default `maxmem` is 32 MiB, so pass `maxmem: 256 * 1024 * 1024`. That fits easily in a Netlify Function's 1024 MB. Store `scrypt$N$r$p$saltB64$hashB64` in `STAFF_PASSWORD_HASH` (shared staff password, D6) and `OWNER_PASSPHRASE_HASH` (owner, needed at Approve). Compare with `crypto.timingSafeEqual` (constant time). The cheat sheet itself doesn't cover comparison, but Node documents `timingSafeEqual` for this purpose.

## Session cookies (Session Management Cheat Sheet)

- Session IDs: **≥ 64 bits of entropy** from a CSPRNG. We use 128 bits (`randomBytes(16)`).
- Attributes: `Secure`, `HttpOnly`, `SameSite=Strict` (preferred), no `Domain`, narrow `Path`. Use the **`__Host-` prefix**, which requires `Secure`, no `Domain` and `Path=/`:
  `Set-Cookie: __Host-mcc_session=<value>; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`
- SameSite is defence in depth, **not** a full CSRF defence. We also check the `Origin` header on every POST and require the passphrase again on Approve.
- **Timeouts** enforced server-side: idle and absolute. OWASP gives 15–30 min idle for low-risk apps and 2–5 min for high-value ones, and cites NIST 800-63B-4 (AAL2: ≤ 24 h overall, ≤ 1 h inactivity). **Ours: 12 h absolute, 1 h idle** (re-signed on activity). Approve uses step-up auth, which covers the high-value action.
- Issue a **new** session ID at login (prevents session fixation).
- **Logout:** clear the cookie (empty value, past expiry). The cheat sheet says deleting a cookie doesn't invalidate a stolen copy. We have no server-side store (stateless Functions), so the real revocation is **rotating `SESSION_SECRET`**, which voids every session and proposal. Document this trade-off as accepted for a small shop. Rotate the staff password (new hash, redeploy) when someone leaves.
- **Roles:** the session carries `role: "staff"` after the staff password. Chat, proposals and sold-out toggles need `staff`. Approve additionally needs the **owner passphrase** in the same request (step-up), checked against `OWNER_PASSPHRASE_HASH`; a staff session alone can never commit.

See `examples/01-passphrase-scrypt.mjs` and `examples/02-session-cookie.mjs`.
