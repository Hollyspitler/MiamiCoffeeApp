// Stateless signed session cookie: __Host-mcc_session, HMAC-signed { sid, role, name, started, seen }.
// 12 h absolute and 1 h idle timeouts, enforced here (OWASP Session Management Cheat Sheet).
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError, requireEnv, sameOrigin } from "./http.mjs";

export const COOKIE = "__Host-mcc_session";
export const ABSOLUTE_MS = 12 * 3600e3;
export const IDLE_MS = 3600e3;

const mac = (data, secret) => createHmac("sha256", secret).update(data).digest("base64url");

export function cookieFor(payload, secret) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const maxAge = Math.max(0, Math.floor((payload.started + ABSOLUTE_MS - payload.seen) / 1000));
  return `${COOKIE}=${data}.${mac(data, secret)}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

export function newSession(role, name, secret, now = Date.now()) {
  const payload = { sid: randomBytes(16).toString("hex"), role, name, started: now, seen: now };
  return { payload, setCookie: cookieFor(payload, secret) };
}

export const clearCookie = () => `${COOKIE}=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;

export function readSession(cookieHeader, secret, now = Date.now()) {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(cookieHeader ?? "");
  if (!m) return { ok: false, why: "no session" };
  const [data, sig] = m[1].split(".");
  const want = Buffer.from(mac(data ?? "", secret)), got = Buffer.from(sig ?? "");
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, why: "bad signature" };
  let s;
  try { s = JSON.parse(Buffer.from(data, "base64url").toString()); } catch { return { ok: false, why: "bad payload" }; }
  if (!["staff", "owner"].includes(s.role)) return { ok: false, why: "bad role" };
  if (now - s.started > ABSOLUTE_MS) return { ok: false, why: "expired (absolute)" };
  if (now - s.seen > IDLE_MS) return { ok: false, why: "expired (idle)" };
  return { ok: true, session: s };
}

// For handlers: checks Origin on POST, the cookie, and the role. Returns the session plus a
// refreshed Set-Cookie (sliding idle timeout) to attach to the response.
export function requireSession(req, { role = "staff" } = {}) {
  if (!sameOrigin(req)) throw new HttpError(403, "cross-origin request refused");
  const { SESSION_SECRET } = requireEnv("SESSION_SECRET");
  const r = readSession(req.headers.get("cookie"), SESSION_SECRET);
  if (!r.ok) throw new HttpError(401, "Please sign in again.");
  if (role === "owner" && r.session.role !== "owner") throw new HttpError(403, "Only the owner can do this.");
  const now = Date.now();
  const refreshed = { ...r.session, seen: now };
  return { session: r.session, setCookie: cookieFor(refreshed, SESSION_SECRET) };
}
