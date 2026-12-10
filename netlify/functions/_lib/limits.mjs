// A small in-memory rate limiter for the public Functions (poll, insights). It runs per warm Function instance, on top of the
// platform rate limit in each Function's config, so it is a second fence, not the only one. Buckets are hashed client
// addresses (the address itself is never stored or logged) and are forgotten after the window.
import { createHash, timingSafeEqual } from "node:crypto";

const buckets = new Map();
export function hit(key, { limit, windowMs, now = Date.now() }) {
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) { buckets.set(key, arr); return false; }
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < windowMs)) buckets.delete(k);
  return true;
}
export const resetLimits = () => buckets.clear();
// Hashed bucket for the caller; the salt rotates daily so buckets can't be linked across days.
export function bucketOf(req, now = new Date()) {
  const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  return createHash("sha256").update(`${now.toISOString().slice(0, 10)}|${ip}`).digest("hex").slice(0, 16);
}
export function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? "")), y = Buffer.from(String(b ?? ""));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
