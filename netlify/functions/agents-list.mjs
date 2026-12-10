// GET /api/agents (super_admin) → [{ name, displayName, role, model, personality }]. Never prompt bodies.
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { publicAgents } from "./_lib/claude.mjs";

export default handle("agents-list", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  await requireSuperAdmin(req);
  return json({ agents: publicAgents() });
});

export const config = { path: "/api/agents" };
