// scrypt hashing at OWASP's minimum (N=2^17, r=8, p=1), constant-time compare.
// Stored format: scrypt$N$r$p$saltB64$hashB64. Only hashes live in env vars.
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
const N = 2 ** 17, R = 8, P = 1, KEYLEN = 32;
const MAXMEM = 256 * 1024 * 1024; // N=2^17, r=8 needs ~128 MiB; Node's default maxmem is 32 MiB

export async function hashSecret(secret, { n = N, r = R, p = P } = {}) {
  const salt = randomBytes(16);
  const key = await scryptAsync(String(secret).normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM });
  return `scrypt$${n}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifySecret(secret, stored) {
  if (typeof secret !== "string" || !secret || typeof stored !== "string") return false;
  const [alg, n, r, p, saltB64, keyB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !keyB64) return false;
  const want = Buffer.from(keyB64, "base64");
  const got = await scryptAsync(secret.normalize("NFKC"), Buffer.from(saltB64, "base64"), want.length,
    { N: Number(n), r: Number(r), p: Number(p), maxmem: MAXMEM });
  return got.length === want.length && timingSafeEqual(got, want);
}
