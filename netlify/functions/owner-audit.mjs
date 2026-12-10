// GET /api/owner/audit (super_admin): the allergen audit trail, newest first. One entry per approved proposal that touched allergen,
// may-contain or sensitivity tags (written by agents-approve): who asked, which agent, who approved, when, which commit, what changed.
// The same facts are in git as commit trailers (Proposed-by-agent, Requested-by, Approved-by, Proposal-id).
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { store } from "./_lib/stores.mjs";

export default handle("owner-audit", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  await requireSuperAdmin(req);
  const s = store("audit"), { blobs } = await s.list({ prefix: "e/" });
  const entries = [];
  for (const b of blobs.slice(-200)) { const e = await s.get(b.key, { type: "json" }); if (e) entries.push(e); }
  return json({ entries: entries.sort((a, b) => b.at - a.at) });
});

export const config = { path: "/api/owner/audit", rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
