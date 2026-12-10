// Supplier labels → re-check alerts (super_admin).
//   POST /api/owner/recheck { product: { name, optionId?, itemIds? }, text? | label? } → { impact, alert, proposal }
//        Lists every affected item and, when the new label adds allergens or sensitivities, a proposal that records them and clears
//        the owner's "reviewed" date on those items. Nothing is removed silently. The label text is untrusted data.
//   GET  /api/owner/recheck → open alerts.   POST { resolve: id } → closes one.
import { randomUUID } from "node:crypto";
import { json, error, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { store } from "./_lib/stores.mjs";
import { parseLabel, labelImpact } from "./_lib/owner-core.mjs";

export async function openAlerts() {
  const s = store("rechecks"), { blobs } = await s.list();
  const out = [];
  for (const b of blobs) { const a = await s.get(b.key, { type: "json" }); if (a?.status === "open") out.push(a); }
  return out.sort((a, b) => b.created - a.created);
}

export default handle("owner-recheck", async (req) => {
  const user = await requireSuperAdmin(req);
  if (req.method === "GET") return json({ alerts: await openAlerts() });
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  const body = await readJson(req, 16 * 1024);
  if (body.resolve) {
    const s = store("rechecks"), a = await s.get(String(body.resolve), { type: "json" });
    if (!a) return error(404, "Alert not found.");
    await s.setJSON(a.id, { ...a, status: "resolved", resolvedAt: Date.now() });
    return json({ ok: true });
  }
  const name = String(body.product?.name ?? "").trim().slice(0, 80);
  if (!name) return error(400, "Say which product the label is for.");
  const label = body.label && typeof body.label === "object" ? body.label : parseLabel(body.text);
  const base = await currentMenu();
  const impact = labelImpact(base.menu, { name, optionId: body.product?.optionId, itemIds: (body.product?.itemIds ?? []).slice(0, 40) }, label);
  let proposal = null;
  if (impact.operations.length) {
    const built = await buildProposal({ summary: `${name}: new supplier label, update allergens and ask for a re-check`, operations: impact.operations.slice(0, 20) },
      { base: base.menu, baseText: base.text, baseSha: base.sha, agent: "food-labeling-compliance", requestedBy: user.userId, secret: signingSecret() });
    if (built.error) return error(400, built.error);
    await saveProposal(built);
    proposal = proposalView({ ...built, status: "pending" });
  }
  let alert = null;
  if (impact.needsRecheck) {
    alert = { id: randomUUID(), status: "open", created: Date.now(), product: name, affected: impact.affectedItems.map((a) => ({ itemId: a.itemId, name: a.name.en })), mayContain: impact.optionMayContain, proposalId: proposal?.id ?? null };
    await store("rechecks").setJSON(alert.id, alert);
  }
  console.log(`[owner-recheck] affected=${impact.affectedItems.length} ops=${impact.operations.length}`);
  return json({ impact, alert, proposal });
});

export const config = { path: "/api/owner/recheck", rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
