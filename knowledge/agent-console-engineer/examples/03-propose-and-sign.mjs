// Example 3: handle a propose_menu_change tool call: check the operations, apply them to the
// current data/menu.json, validate the result with Ajv (JSON Schema 2020-12), build the file list
// (only paths on the D5 allowlist), sign the proposal with HMAC, and verify the signature on Approve
// (tampering and expiry are rejected). Uses docs/samples/ as the "current main".
// Run from the repo root: node knowledge/agent-console-engineer/examples/03-propose-and-sign.mjs
// Rules: docs/04-agent-console-and-security.md, menu-schema-and-validation and secrets-and-sessions skills.
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

// D5: the console edits content only.
const ALLOW = [/^data\/menu\.json$/, /^public\/images\/menu\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/];
export function checkPath(path) {
  if (typeof path !== "string" || path.startsWith("/") || path.includes("..") || path.includes("\\") || path.includes("\0")) return `unsafe path: ${path}`;
  return ALLOW.some((r) => r.test(path)) ? null : `not editable from the console (D5): ${path}`;
}

const schema = JSON.parse(readFileSync("docs/samples/menu.schema.json", "utf8"));
const current = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const validateMenu = ajv.compile(schema);
const OPS = ["add_item", "update_item", "remove_item", "set_price", "set_nutrition", "add_modifier_option", "add_image"];

export function buildProposal(input, base) {
  if (!Array.isArray(input.operations) || !input.operations.length) return { error: "no operations" };
  if (input.operations.length > 20) return { error: "more than 20 operations" };
  const m = structuredClone(base), files = [];
  const item = (id) => m.items.find((i) => i.id === id);
  for (const op of input.operations) {
    if (!OPS.includes(op.op)) return { error: `unknown operation ${op.op}` };
    if (op.op === "add_item") { if (item(op.item.id)) return { error: `item ${op.item.id} exists` }; m.items.push(op.item); }
    else if (op.op === "set_price") { const s = item(op.itemId)?.sizes.find((x) => x.id === op.sizeId); if (!s) return { error: "unknown item/size" }; s.price = op.price; }
    else if (op.op === "add_image") {
      const err = checkPath(op.path); if (err) return { error: err };
      files.push({ path: op.path, base64: op.base64 });
      const it = item(op.itemId); if (!it) return { error: "unknown item" };
      it.photo = { src: op.path.replace(/^public/, ""), width: op.width, height: op.height, alt: op.alt };
    } else return { error: `${op.op} not handled in this example` };
  }
  const [d, n] = m.menuVersion.split("."); m.menuVersion = `${d}.${Number(n) + 1}`;
  if (!validateMenu(m)) return { error: "schema: " + validateMenu.errors.map((e) => `${e.instancePath} ${e.message}`).join("; ") };
  files.unshift({ path: "data/menu.json", content: JSON.stringify(m, null, 2) + "\n" });
  for (const f of files) { const err = checkPath(f.path); if (err) return { error: err }; }
  return { files, menuVersion: m.menuVersion };
}

// Canonical JSON: sort keys at every level. (Careful: JSON.stringify(o, Object.keys(o).sort())
// looks similar but its key list also filters NESTED objects, which would silently drop
// operations[] and files[] from the signature.)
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

// Tool input as Claude would send it (request: "add an oat milk lavender latte at $5.75, 210 calories"; here: a price change + photo)
const input = { summary: "Cortadito to $4.00 and add its new photo", operations: [
  { op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4.0 },
  { op: "add_image", itemId: "cortadito", path: "public/images/menu/cortadito-v2.jpg", base64: "/9j/4AAQSkZJRg==", width: 1200, height: 1200,
    alt: { en: "Cortadito in a small glass", es: "Cortadito en vaso pequeño" } },
] };
const built = buildProposal(input, current);
assert.equal(built.error, undefined, built.error);
assert.deepEqual(built.files.map((f) => f.path), ["data/menu.json", "public/images/menu/cortadito-v2.jpg"]);
assert.equal(built.menuVersion, "2026-12-09.2");

// Rejected before the owner ever sees them (error goes back to the agent as is_error tool_result):
assert.match(buildProposal({ operations: [{ op: "write_file", path: "netlify.toml" }] }, current).error, /unknown operation/);
assert.match(buildProposal({ operations: [{ op: "add_image", itemId: "cortadito", path: "public/app.js", base64: "", width: 1, height: 1, alt: { en: "x", es: "x" } }] }, current).error, /D5/);
assert.match(buildProposal({ operations: [{ op: "add_image", itemId: "cortadito", path: "public/images/menu/../../sw.js", base64: "", width: 1, height: 1, alt: { en: "x", es: "x" } }] }, current).error, /unsafe/);
assert.match(buildProposal({ operations: [{ op: "set_price", itemId: "cold-brew", sizeId: "12oz", price: -1 }] }, current).error, /schema/);
for (const p of ["netlify.toml", "data/menu.schema.json", ".claude/agents/x.md", "public/sw.js", "scripts/build.mjs"]) assert.match(checkPath(p), /D5/, p);

const secret = "test-secret-at-least-32-bytes-long!!";
const proposal = { id: randomUUID(), agent: "menu-data-nutrition", requestedBy: "00000000-0000-4000-8000-000000000001" /* Supabase user id (sub), never a name or email */, summary: input.summary,
  baseSha: "a".repeat(40), operations: input.operations, files: built.files, exp: Date.now() + 30 * 60_000 };
const sig = sign(proposal, secret);
assert.equal(verify(proposal, sig, secret), null);
assert.equal(verify({ ...proposal, summary: input.summary + "!" }, sig, secret), "bad signature"); // one byte changed
const tampered = structuredClone(proposal); tampered.operations[0].price = 0.4;
assert.equal(verify(tampered, sig, secret), "bad signature"); // price changed after review
assert.equal(verify(proposal, sig, "a-different-secret-value-of-32-bytes"), "bad signature");
assert.equal(verify(proposal, sig, secret, proposal.exp + 1), "expired");
console.log("OK: operations applied and schema-valid; D5 allowlist, unknown ops and bad prices rejected; HMAC catches tampering and expiry");
