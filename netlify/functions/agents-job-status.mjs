// GET /api/agents/jobs/:id (super_admin) → { status: running|done|error, progress, result | error, proposals, updatedAt }
import { json, error, methodNotAllowed, handle } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { store } from "./_lib/stores.mjs";

export default handle("agents-job-status", async (req) => {
  if (req.method !== "GET") return methodNotAllowed("GET");
  await requireSuperAdmin(req);
  const id = new URL(req.url).pathname.split("/").pop();
  if (!/^[0-9a-f-]{36}$/.test(id)) return error(400, "bad job id");
  const job = await store("jobs").get(id, { type: "json" });
  if (!job) return json({ id, status: "queued", progress: "Waiting to start" });
  return json(job);
});

export const config = { path: "/api/agents/jobs/:id", method: "GET" };
