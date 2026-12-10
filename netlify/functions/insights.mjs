// Anonymous, opt-in owner insights (ADR 0016). OFF unless the Netlify env var INSIGHTS_ENABLED=1.
//   POST /api/insights { type: "filter", key: <allergen or sensitivity id> } | { type: "search", key: <fixed term> } → 204
//   GET  /api/insights (super_admin) → { enabled, days: { <date>: { filter: {...}, search: {...} } } }
// Counts only: no id, no address, no free text (only the fixed lists below are ever stored), one JSON doc per day.
import { store } from "./_lib/stores.mjs";
import { json, error, methodNotAllowed, readJson, handle, sameOrigin } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
import { hit, bucketOf } from "./_lib/limits.mjs";
import { AVOIDABLE, shopDay } from "../../public/js/menu-core.js";

export const SEARCH_TERMS = ["milk", "vegan", "iced", "hot", "cookie", "donut", "latte", "cold brew", "tea", "smoothie", "juice", "croissant", "pastelito", "sandwich", "dairy-free", "gluten-free", "under 200 calories", "decaf", "empanada", "chocolate"];
const enabled = () => process.env.INSIGHTS_ENABLED === "1";

export default handle("insights", async (req) => {
  if (req.method === "GET") {
    await requireSuperAdmin(req);
    const s = store("insights");
    const { blobs } = await s.list({ prefix: "day/" });
    const days = {};
    for (const b of blobs.slice(-30)) days[b.key.slice(4)] = await s.get(b.key, { type: "json" });
    return json({ enabled: enabled(), days });
  }
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  if (!enabled()) return error(404, "not found");
  if (!sameOrigin(req)) return error(403, "cross-origin request refused");
  if (!hit(`insights:${bucketOf(req)}`, { limit: 60, windowMs: 60_000 })) return error(429, "Too many requests.");
  const body = await readJson(req, 256);
  const ok = (body.type === "filter" && AVOIDABLE.includes(body.key)) || (body.type === "search" && SEARCH_TERMS.includes(body.key));
  if (!ok) return error(400, "Only the fixed lists are counted.");
  const s = store("insights"), key = `day/${shopDay()}`;
  const doc = (await s.get(key, { type: "json" })) ?? { filter: {}, search: {} };
  doc[body.type][body.key] = (doc[body.type][body.key] ?? 0) + 1;
  await s.setJSON(key, doc);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
});

export const config = { path: "/api/insights", rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] } };
