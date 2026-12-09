// Example 3: validate a propose_change tool call against the allowlist, sign it with HMAC,
// and verify the signature on Approve (tampering and expiry are rejected).
// Run: node knowledge/agent-console-engineer/examples/03-propose-and-sign.mjs
// Rules: docs/04-agent-console-and-security.md (allowlist), secrets-and-sessions skill.
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

const DENY = [/^netlify\//, /^netlify\.toml$/, /^package(-lock)?\.json$/, /^scripts\//, /^\.claude\//,
  /^\.github\//, /^\.git\//, /^public\/console\//, /^public\/_(headers|redirects)$/, /\.(m?js|ts|mts)$/i];
const ALLOW = [/^public\/(menu|hours)\.json$/, /^public\/.+\.html$/, /^public\/.+\.css$/, /^docs\/.+\.md$/];

export function validateFiles(files) {
  if (!Array.isArray(files) || files.length === 0) return "no files";
  if (files.length > 10) return "more than 10 files";
  let bytes = 0;
  for (const { path, content } of files) {
    if (typeof path !== "string" || typeof content !== "string") return "bad file entry";
    if (path.startsWith("/") || path.includes("..") || path.includes("\\") || path.includes("\0")) return `unsafe path: ${path}`;
    if (DENY.some((r) => r.test(path))) return `not editable: ${path}`;
    if (!ALLOW.some((r) => r.test(path))) return `not in allowlist: ${path}`;
    if (path.endsWith(".json")) { try { JSON.parse(content); } catch { return `invalid JSON: ${path}`; } }
    bytes += Buffer.byteLength(content, "utf8");
  }
  return bytes > 200_000 ? "over 200 KB" : null;
}

// Canonical JSON: sort keys at every level. (Careful: JSON.stringify(o, Object.keys(o).sort())
// looks similar but its key list also filters NESTED objects, which would silently drop
// files[].path and files[].content from the signature.)
const canonical = (v) => Array.isArray(v) ? `[${v.map(canonical).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`
  : JSON.stringify(v);
export function sign(proposal, secret) {
  return createHmac("sha256", secret).update(canonical(proposal)).digest("base64url");
}
export function verify(proposal, sig, secret, now = Date.now()) {
  const want = Buffer.from(sign(proposal, secret)); const got = Buffer.from(String(sig));
  if (want.length !== got.length || !timingSafeEqual(want, got)) return "bad signature";
  if (now > proposal.exp) return "expired";
  return null;
}

// Tool input as Claude would send it
const input = { summary: "menu: add guava pastelito",
  files: [{ path: "public/menu.json", content: '{"updated":"2026-12-09","sections":[]}' }] };
assert.equal(validateFiles(input.files), null);

for (const [path, why] of [["netlify.toml", "not editable"], ["public/sw.js", "not editable"], ["public/app.js", "not editable"],
  [".claude/agents/x.md", "not editable"], ["../netlify.toml", "unsafe"], ["/etc/passwd", "unsafe"],
  ["public\\menu.json", "unsafe"], ["public/console/index.html", "not editable"], ["README.md", "not in allowlist"]]) {
  assert.match(validateFiles([{ path, content: "x" }]), new RegExp(why), path);
}
assert.equal(validateFiles(Array.from({ length: 11 }, (_, i) => ({ path: `docs/n${i}.md`, content: "x" }))), "more than 10 files");

const secret = "test-secret-at-least-32-bytes-long!!";
const proposal = { id: randomUUID(), agent: "coffee-business-advisor", summary: input.summary,
  baseSha: "a".repeat(40), files: input.files, exp: Date.now() + 30 * 60_000 };
const sig = sign(proposal, secret);
assert.equal(verify(proposal, sig, secret), null);
assert.equal(verify({ ...proposal, summary: "menu: add guava pastelitos" }, sig, secret), "bad signature"); // one byte changed
const tampered = { ...proposal, files: [{ path: "public/menu.json", content: '{"updated":"2026-12-10","sections":[]}' }] };
assert.equal(verify(tampered, sig, secret), "bad signature"); // file content changed after review
assert.equal(verify(proposal, sig, "a-different-secret-value-of-32-bytes"), "bad signature");
assert.equal(verify(proposal, sig, secret, proposal.exp + 1), "expired");
console.log("OK: allowlist accepts menu.json, rejects 10 bad paths and 11 files; HMAC catches tampering and expiry");
