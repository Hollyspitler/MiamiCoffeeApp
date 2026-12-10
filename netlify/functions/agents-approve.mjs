// POST /api/agents/approve body { id }. super_admin only (D9/D10); a TOTP step-up (aal2) comes with D11.
// Order matters: nothing touches GitHub until the role, signature, expiry, validation and
// allowlist checks all pass. Then: main still at baseSha? → blobs → tree → commit → move main (no force).
import { json, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { verify, checkFiles, commitMessage } from "./_lib/proposal.mjs";
import { validateMenu } from "./_lib/menu-validate.mjs";
import { getProposal, updateProposal, proposalView } from "./_lib/proposals-store.mjs";
import { getUploadBytes } from "./_lib/uploads.mjs";
import { headSha, commitFiles, readFileAt } from "./_lib/github.mjs";
import { store } from "./_lib/stores.mjs";
import { allergenChanges, auditEntry } from "./_lib/owner-core.mjs";
import { createHash } from "node:crypto";

export default handle("agents-approve", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const user = await requireSuperAdmin(req);
  const secret = signingSecret();
  const body = await readJson(req, 4096);
  const headers = {};
  const rec = await getProposal(body.id);
  if (!rec) return json({ error: "Proposal not found." }, { status: 404, headers });
  if (rec.status !== "pending") return json({ error: `This proposal is already ${rec.status}.` }, { status: 409, headers });
  const p = rec.proposal;
  const why = verify(p, rec.sig, secret);
  if (why) {
    console.log(`[agents-approve] proposal=${p.id} rejected: ${why}`);
    return json({ error: why === "expired" ? "This proposal expired (30 minutes). Ask the agent again." : "This proposal was changed after it was made. Ask the agent again." }, { status: 409, headers });
  }

  // Never trust storage or the browser: re-check paths, sizes and the menu itself.
  const fileErr = checkFiles(p.files);
  if (fileErr) return json({ error: fileErr }, { status: 400, headers });
  const menuFile = p.files.find((f) => f.path === "data/menu.json");
  let menu;
  try { menu = JSON.parse(menuFile?.content ?? ""); } catch { return json({ error: "menu file is not JSON" }, { status: 400, headers }); }
  const report = validateMenu(menu);
  if (!report.valid) return json({ error: `The menu fails validation: ${report.errors.slice(0, 5).join("; ")}` }, { status: 400, headers });

  // Photos: bytes from the upload store, checked against the sha256 in the signed proposal.
  const files = [];
  for (const f of p.files) {
    if (f.content != null) { files.push({ path: f.path, content: f.content }); continue; }
    const bytes = await getUploadBytes(f.uploadId);
    if (!bytes) return json({ error: "A photo in this proposal has expired. Upload it again." }, { status: 409, headers });
    if (createHash("sha256").update(bytes).digest("hex") !== f.sha256) return json({ error: "A photo changed after review." }, { status: 409, headers });
    files.push({ path: f.path, base64: bytes.toString("base64") });
  }

  if ((await headSha()) !== p.baseSha) {
    await updateProposal(p.id, { status: "stale" });
    return json({ error: "The menu changed since this proposal. Ask the agent again." }, { status: 409, headers });
  }
  let commitSha;
  try {
    ({ commitSha } = await commitFiles({ baseSha: p.baseSha, files, message: commitMessage(p) }));
  } catch (e) {
    if (e.status === 409) await updateProposal(p.id, { status: "stale" });
    throw e;
  }
  const next = await updateProposal(p.id, { status: "approved", commitSha, approvedAt: Date.now(), approvedBy: user.userId });
  // Allergen audit trail (owner-audit): a failure here never undoes a commit that already happened.
  try {
    const before = JSON.parse(await readFileAt("data/menu.json", p.baseSha));
    const changes = allergenChanges(before, menu);
    if (changes.length) {
      const at = Date.now();
      await store("audit").setJSON(`e/${String(at).padStart(14, "0")}-${p.id}`, auditEntry({ proposal: p, approvedBy: user.userId, at, commitSha, changes: changes.slice(0, 60) }));
    }
  } catch { console.error("[agents-approve] audit entry not written"); }
  console.log(`[agents-approve] proposal=${p.id} agent=${p.agent} files=${files.map((f) => f.path).join(",")} commit=${commitSha}`);
  return json({ ok: true, commitSha, proposal: proposalView(next) }, { headers });
});

export const config = { path: "/api/agents/approve" };
