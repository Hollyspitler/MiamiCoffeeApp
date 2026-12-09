// GET /api/agents (staff) → [{ name, displayName, role, model, personality }]. Never prompt bodies.
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { publicAgents } from "./_lib/claude.mjs";

export default handle("agents-list", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  const { setCookie } = requireSession(req);
  return json({ agents: publicAgents() }, { headers: { "Set-Cookie": setCookie } });
});

export const config = { path: "/api/agents" };
