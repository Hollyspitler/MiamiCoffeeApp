// Example 1: hash and verify the owner passphrase with scrypt at OWASP's minimum (N=2^17, r=8, p=1).
// Run: node knowledge/security-engineer/examples/01-passphrase-scrypt.mjs
// Also a CLI: node .../01-passphrase-scrypt.mjs hash "my long passphrase"  → value for OWNER_PASSPHRASE_HASH
import assert from "node:assert/strict";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const scryptAsync = promisify(scrypt);

const N = 2 ** 17, r = 8, p = 1, KEYLEN = 32;
const MAXMEM = 256 * 1024 * 1024; // N=2^17,r=8 needs ~128 MiB; Node's default maxmem is 32 MiB

export async function hashPassphrase(pass) {
  const salt = randomBytes(16);
  const key = await scryptAsync(pass.normalize("NFKC"), salt, KEYLEN, { N, r, p, maxmem: MAXMEM });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassphrase(pass, stored) {
  const [alg, n, rr, pp, saltB64, keyB64] = String(stored).split("$");
  if (alg !== "scrypt") return false;
  const want = Buffer.from(keyB64, "base64");
  const got = await scryptAsync(pass.normalize("NFKC"), Buffer.from(saltB64, "base64"), want.length,
    { N: Number(n), r: Number(rr), p: Number(pp), maxmem: MAXMEM });
  return got.length === want.length && timingSafeEqual(got, want); // constant-time compare
}

if (process.argv[2] === "hash") {
  console.log(await hashPassphrase(process.argv[3] ?? ""));
} else {
  const t = Date.now();
  const stored = await hashPassphrase("guava pastelito at sunrise on Calle Ocho");
  console.log(`hash took ${Date.now() - t} ms:`, stored.slice(0, 40) + "…");
  assert.equal(await verifyPassphrase("guava pastelito at sunrise on Calle Ocho", stored), true);
  assert.equal(await verifyPassphrase("guava pastelito at sunrise on calle ocho", stored), false);
  assert.notEqual(stored, await hashPassphrase("guava pastelito at sunrise on Calle Ocho")); // unique salt
  console.log("OK: right passphrase accepted, wrong one rejected, salts are unique");
}
