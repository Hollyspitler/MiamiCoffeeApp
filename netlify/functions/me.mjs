// GET /api/me → { userId, email, role, aal } for any signed-in user, so the console can show
// "no access" to a regular user. Every other console Function still checks super_admin itself.
import { json, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireUser } from "./_lib/auth.mjs";

export default handle("me", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  return json(await requireUser(req));
});

export const config = { path: "/api/me" };
