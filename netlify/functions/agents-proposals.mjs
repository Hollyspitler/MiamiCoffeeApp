// GET /api/agents/proposals (staff) → recent proposals with their review (item diff, raw diff,
// validation warnings) and status: pending, approved, stale. Expired ones are flagged.
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { listProposals } from "./_lib/proposals-store.mjs";

export default handle("agents-proposals", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  const { session, setCookie } = requireSession(req);
  return json({ proposals: await listProposals(), canApprove: session.role === "owner" }, { headers: { "Set-Cookie": setCookie } });
});

export const config = { path: "/api/agents/proposals" };
