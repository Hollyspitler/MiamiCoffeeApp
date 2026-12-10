// GET /api/agents/proposals (super_admin) → recent proposals with their review (item diff, raw diff,
// validation warnings) and status: pending, approved, stale. Expired ones are flagged.
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { listProposals } from "./_lib/proposals-store.mjs";

export default handle("agents-proposals", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  await requireSuperAdmin(req);
  return json({ proposals: await listProposals(), canApprove: true });
});

export const config = { path: "/api/agents/proposals" };
