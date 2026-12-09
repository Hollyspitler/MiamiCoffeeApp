// GET  /api/availability → { date, items: { itemId: { soldOut, by, at } } } for today's shop date.
// POST /api/availability (staff) body { itemId, soldOut } → toggles "sold out today".
// Blobs store "availability", one key per item per day (<date>/<itemId>), so two staff toggling
// different items can't overwrite each other. Flags reset at midnight America/New_York.
import menu from "../../data/menu.json" with { type: "json" };
import { store } from "./_lib/stores.mjs";
import { json, error, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { shopDay } from "../../public/js/menu-core.js";

const ITEM_IDS = new Set(menu.items.map((i) => i.id));

async function today() {
  const date = shopDay();
  const s = store("availability");
  const { blobs } = await s.list({ prefix: `${date}/` });
  const items = {};
  for (const b of blobs) {
    const v = await s.get(b.key, { type: "json" });
    if (v?.soldOut) items[b.key.slice(date.length + 1)] = v;
  }
  return { date, items };
}

export default handle("availability", async (req) => {
  if (req.method === "GET") return json(await today(), { cache: "public, max-age=30" });
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  const { session, setCookie } = requireSession(req);
  const body = await readJson(req, 4096);
  if (!ITEM_IDS.has(body.itemId)) return error(400, "unknown item");
  if (typeof body.soldOut !== "boolean") return error(400, "soldOut must be true or false");
  const key = `${shopDay()}/${body.itemId}`;
  if (body.soldOut) await store("availability").setJSON(key, { soldOut: true, by: session.name, at: new Date().toISOString() });
  else await store("availability").delete(key);
  console.log(`[availability] ${body.itemId} soldOut=${body.soldOut} role=${session.role}`);
  return json(await today(), { headers: { "Set-Cookie": setCookie } });
});

export const config = { path: "/api/availability", method: ["GET", "POST"] };
