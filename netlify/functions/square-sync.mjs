// POST /api/square/sync (super_admin). Reads the Square catalog (read-only) and turns the differences from data/menu.json into an
// ordinary owner-approved proposal: price changes for matching items, hidden draft items for new ones. It never writes the live
// menu and never writes to Square (ADR 0014).
import { json, error, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSuperAdmin, signingSecret } from "./_lib/auth.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { listCatalog } from "./_lib/square.mjs";
import { parseSquareCatalog, squareDiff } from "./_lib/owner-core.mjs";
import { shopDay } from "../../public/js/menu-core.js";

export default handle("square-sync", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const user = await requireSuperAdmin(req);
  const secret = signingSecret();
  const catalog = parseSquareCatalog(await listCatalog());
  const base = await currentMenu();
  const diff = squareDiff(base.menu, catalog, { today: shopDay() });
  let proposal = null;
  if (diff.operations.length) {
    const built = await buildProposal({ summary: `sync ${diff.lines.length} change${diff.lines.length === 1 ? "" : "s"} from Square`, operations: diff.operations.slice(0, 20) },
      { base: base.menu, baseText: base.text, baseSha: base.sha, agent: "menu-data-nutrition", requestedBy: user.userId, secret });
    if (built.error) return error(400, built.error);
    await saveProposal(built);
    proposal = proposalView({ ...built, status: "pending" });
  }
  console.log(`[square-sync] posItems=${catalog.length} changes=${diff.lines.length}`);
  return json({ posItems: catalog.length, lines: diff.lines, notInPos: diff.notInPos, truncated: diff.operations.length > 20, proposal });
});

export const config = { path: "/api/square/sync", rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ["ip", "domain"] } };
