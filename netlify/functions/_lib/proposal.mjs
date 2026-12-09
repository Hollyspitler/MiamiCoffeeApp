// Build, sign and verify menu change proposals (docs/04 §4.3). A proposal is the exact set of files
// Approve will commit, signed with HMAC so nothing can change between review and commit.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { applyOperations, checkToolInput } from "./operations.mjs";
import { validateMenu } from "./menu-validate.mjs";
import { itemDiff, lineDiff } from "../../../public/js/menu-core.js";

export const PROPOSAL_TTL_MS = 30 * 60_000;
export const MAX_FILES = 10;
export const MAX_TOTAL_BYTES = 8 * 1024 * 1024;

// D5: content only. Everything else (code, config, schema, agents, docs) is denied.
const ALLOW = [/^data\/menu\.json$/, /^public\/images\/menu\/[a-z0-9-]+\.(jpg|jpeg|png|webp|avif)$/];
export function checkPath(path) {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.includes("..") || path.includes("\\") || path.includes("\0")) return `unsafe path: ${String(path)}`;
  return ALLOW.some((r) => r.test(path)) ? null : `not editable from the console (content only): ${path}`;
}

export function checkFiles(files) {
  if (!Array.isArray(files) || !files.length) return "no files";
  if (files.length > MAX_FILES) return `more than ${MAX_FILES} files`;
  let total = 0;
  for (const f of files) {
    const err = checkPath(f.path);
    if (err) return err;
    total += f.content != null ? Buffer.byteLength(f.content) : Number(f.bytes ?? 0);
  }
  return total > MAX_TOTAL_BYTES ? "proposal is larger than 8 MB" : null;
}

// Canonical JSON: keys sorted at every level, so the signature covers nested operations and files.
export const canonical = (v) => Array.isArray(v) ? `[${v.map(canonical).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`
  : JSON.stringify(v);

export const sign = (proposal, secret) => createHmac("sha256", secret).update(canonical(proposal)).digest("base64url");

export function verify(proposal, sig, secret, now = Date.now()) {
  const want = Buffer.from(sign(proposal, secret)), got = Buffer.from(String(sig ?? ""));
  if (want.length !== got.length || !timingSafeEqual(want, got)) return "bad signature";
  if (!(now <= proposal.exp)) return "expired";
  return null;
}

export const menuFileText = (menu) => JSON.stringify(menu, null, 2) + "\n";

// input = { summary, operations } from the tool call. Returns { error } (sent back to the agent as
// an is_error tool_result) or { proposal, sig, review } for the console.
export async function buildProposal(input, { base, baseText, baseSha, agent, requestedBy, getUpload, secret, now = new Date() }) {
  const inputErr = checkToolInput(input);
  if (inputErr) return { error: `invalid tool input: ${inputErr}` };
  const applied = await applyOperations(base, input.operations, { getUpload, now });
  if (applied.error) return { error: applied.error };
  const report = validateMenu(applied.menu);
  if (!report.valid) return { error: `the new menu fails validation: ${report.errors.slice(0, 12).join("; ")}`, report };
  const content = menuFileText(applied.menu);
  const files = [{ path: "data/menu.json", content }, ...applied.images.map(({ path, uploadId, sha256, bytes, type }) => ({ path, uploadId, sha256, bytes, type }))];
  const fileErr = checkFiles(files);
  if (fileErr) return { error: fileErr };
  const proposal = {
    id: randomUUID(), agent, requestedBy, summary: input.summary.trim(), baseSha,
    operations: input.operations, files, menuVersion: applied.menu.menuVersion,
    created: now.getTime(), exp: now.getTime() + PROPOSAL_TTL_MS,
  };
  const review = {
    items: itemDiff(base, applied.menu),
    raw: lineDiff(baseText ?? menuFileText(base), content),
    warnings: newWarnings(base, report.warnings), // only what this change adds, not the whole menu's notes
    photos: applied.images.map((im) => ({ path: im.path, uploadId: im.uploadId, alt: input.operations.find((o) => o.uploadId === im.uploadId)?.alt })),
  };
  return { proposal, sig: sign(proposal, secret), review };
}

function newWarnings(base, warnings) {
  const before = new Set(validateMenu(base).warnings);
  return warnings.filter((w) => !before.has(w));
}

export function commitMessage(p) {
  const subject = `menu: ${p.summary.replace(/[\r\n]+/g, " ").slice(0, 120)}`;
  const clean = (s) => String(s).replace(/[\r\n]+/g, " ").slice(0, 80);
  return `${subject}\n\nProposed-by-agent: ${clean(p.agent)}\nRequested-by: ${clean(p.requestedBy)}\nApproved-by: owner via Agent Console\nProposal-id: ${p.id}\n`;
}
