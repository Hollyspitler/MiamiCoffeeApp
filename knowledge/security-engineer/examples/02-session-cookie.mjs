// Example 2: stateless signed session cookie (__Host- prefix) with absolute + idle timeouts and an Origin check.
// Run: node knowledge/security-engineer/examples/02-session-cookie.mjs
// Facts: docs/sessions-and-passphrase.md (OWASP Session Management Cheat Sheet)
import assert from "node:assert/strict";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const NAME = "__Host-mcc_session", ABSOLUTE_MS = 12 * 3600e3, IDLE_MS = 3600e3;
const b64 = (s) => Buffer.from(s).toString("base64url");
const mac = (data, secret) => createHmac("sha256", secret).update(data).digest("base64url");

export function issue(secret, now = Date.now(), started = now) {
  const payload = b64(JSON.stringify({ sid: randomBytes(16).toString("hex"), started, seen: now })); // 128-bit id
  const value = `${payload}.${mac(payload, secret)}`;
  return `${NAME}=${value}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ABSOLUTE_MS / 1000}`;
}

export function check(cookieHeader, secret, now = Date.now()) {
  const m = new RegExp(`(?:^|;\\s*)${NAME}=([^;]+)`).exec(cookieHeader ?? "");
  if (!m) return { ok: false, why: "no session" };
  const [payload, sig] = m[1].split(".");
  const want = Buffer.from(mac(payload ?? "", secret)), got = Buffer.from(sig ?? "");
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, why: "bad signature" };
  const s = JSON.parse(Buffer.from(payload, "base64url").toString());
  if (now - s.started > ABSOLUTE_MS) return { ok: false, why: "expired (absolute)" };
  if (now - s.seen > IDLE_MS) return { ok: false, why: "expired (idle)" };
  return { ok: true, session: s };
}

export function sameOrigin(req, siteOrigin) {
  return req.method === "GET" || req.headers.get("origin") === siteOrigin;
}

const secret = randomBytes(32).toString("hex");
const t0 = Date.parse("2026-12-09T15:00:00Z");
const setCookie = issue(secret, t0);
assert.match(setCookie, /^__Host-mcc_session=.+; Secure; HttpOnly; SameSite=Strict; Path=\/; Max-Age=43200$/);
const cookie = setCookie.split(";")[0];

assert.equal(check(cookie, secret, t0 + 10 * 60e3).ok, true);
assert.equal(check(cookie, secret, t0 + 2 * 3600e3).why, "expired (idle)");
assert.equal(check(issue(secret, t0 + 12.5 * 3600e3, t0).split(";")[0], secret, t0 + 12.5 * 3600e3).why, "expired (absolute)");
assert.equal(check(cookie, "rotated-secret", t0).why, "bad signature"); // rotating SESSION_SECRET logs everyone out
assert.equal(check(cookie.replace(/.$/, (c) => (c === "A" ? "B" : "A")), secret, t0).why, "bad signature");
assert.equal(check("", secret).why, "no session");

const site = "https://miamicoffee.example";
const post = (origin) => new Request(`${site}/api/agents/approve`, { method: "POST", headers: origin ? { origin } : {} });
assert.equal(sameOrigin(post(site), site), true);
assert.equal(sameOrigin(post("https://evil.example"), site), false);
assert.equal(sameOrigin(post(null), site), false);
console.log("OK: cookie flags right; idle, absolute, tamper, rotation and cross-origin POST all rejected");
