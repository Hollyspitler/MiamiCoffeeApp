// The weekly 2-minute owner review (super_admin).
//   GET  /api/owner/weekly → { unreviewed, drafts, soldPatterns, rechecks, estimated, total }
//   POST /api/owner/weekly { reviewed: [itemId, ...] } → ONE proposal that sets allergensReviewed (today, by owner) on those items.
//        It is still a proposal: the owner taps Approve in Proposals. Only tap for items checked with the kitchen.
import { json, error, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { store } from "./_lib/stores.mjs";
import { weeklyReview, reviewedOp } from "./_lib/owner-core.mjs";
import { openAlerts } from "./owner-recheck.mjs";
import { shopDay } from "../../public/js/menu-core.js";

export default handle("owner-weekly", async (req) => {
  const user = await requireSuperAdmin(req);
  const base = await currentMenu();
  if (req.method === "GET") {
    const s = store("soldlog"), { blobs } = await s.list({ prefix: "day/" });
    const soldLog = {};
    for (const b of blobs.slice(-7)) soldLog[b.key.slice(4)] = await s.get(b.key, { type: "json" });
    return json(weeklyReview(base.menu, { soldLog, rechecks: await openAlerts() }));
  }
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  const body = await readJson(req, 4096);
  const ids = [...new Set(Array.isArray(body.reviewed) ? body.reviewed : [])].slice(0, 20);
  const known = new Set(base.menu.items.map((i) => i.id));
  if (!ids.length || ids.some((id) => !known.has(id))) return error(400, "Pick one or more items on the menu.");
  const built = await buildProposal({ summary: `owner reviewed allergens for ${ids.length} item${ids.length === 1 ? "" : "s"}`, operations: ids.map((id) => reviewedOp(id, shopDay())) },
    { base: base.menu, baseText: base.text, baseSha: base.sha, agent: "food-labeling-compliance", requestedBy: user.userId, secret: signingSecret() });
  if (built.error) return error(400, built.error);
  await saveProposal(built);
  return json({ proposal: proposalView({ ...built, status: "pending" }) });
});

export const config = { path: "/api/owner/weekly", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
