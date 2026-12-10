// POST /api/owner/import { rows: [{ name, price }] } (super_admin) → a proposal that adds each row as a HIDDEN, unconfirmed draft
// item. The rows come from a menu photo read by a console agent with vision (ADR 0015) or typed by the owner. Nothing is published
// until the owner approves the proposal and then fills in and un-hides each item.
import { json, error, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { importDraft } from "./_lib/owner-core.mjs";
import { shopDay } from "../../public/js/menu-core.js";

export default handle("owner-import", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const user = await requireSuperAdmin(req);
  const body = await readJson(req, 32 * 1024);
  const base = await currentMenu();
  const draft = importDraft(base.menu, body.rows, { today: shopDay() });
  if (!draft.operations.length) return json({ lines: [], skipped: draft.skipped, proposal: null });
  const built = await buildProposal({ summary: `add ${draft.lines.length} draft item${draft.lines.length === 1 ? "" : "s"} from a menu photo (unconfirmed, hidden)`, operations: draft.operations.slice(0, 20) },
    { base: base.menu, baseText: base.text, baseSha: base.sha, agent: "menu-data-nutrition", requestedBy: user.userId, secret: signingSecret() });
  if (built.error) return error(400, built.error);
  await saveProposal(built);
  return json({ lines: draft.lines, skipped: draft.skipped, proposal: proposalView({ ...built, status: "pending" }) });
});

export const config = { path: "/api/owner/import", rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] } };
