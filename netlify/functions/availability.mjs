// GET  /api/availability → { date, items: { itemId: { soldOut, by, at } }, special } for today's shop date.
// POST /api/availability (super_admin) body { itemId, soldOut } → toggles "sold out today".
// POST /api/availability (super_admin) body { special: { itemId, note?: { en, es } } | null } → sets or
// clears today's special (store "specials", key <date>); with none set, the weekly pick in menu.json shows.
// Blobs store "availability", one key per item per day (<date>/<itemId>), so two staff toggling
// different items can't overwrite each other. Flags reset at midnight America/New_York.
import menu from "../../data/menu.json" with { type: "json" };
import { store } from "./_lib/stores.mjs";
import { json, error, methodNotAllowed, readJson, handle } from "./_lib/http.mjs";
import { requireSuperAdmin } from "./_lib/auth.mjs";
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
  const special = (await store("specials").get(date, { type: "json" })) ?? null;
  return { date, items, special };
}

const cleanNote = (n) => (typeof n === "string" ? n.replace(/\s+/g, " ").trim().slice(0, 140) : "");

async function setSpecial(body, user) {
  const date = shopDay();
  if (body.special === null) {
    await store("specials").delete(date);
    console.log(`[availability] special cleared user=${user.userId}`);
    return json(await today());
  }
  const sp = body.special;
  if (typeof sp !== "object" || !ITEM_IDS.has(sp.itemId)) return error(400, "unknown item");
  const en = cleanNote(sp.note?.en), es = cleanNote(sp.note?.es) || en;
  const value = { itemId: sp.itemId, ...(en ? { note: { en, es } } : {}), at: new Date().toISOString() };
  await store("specials").setJSON(date, value);
  console.log(`[availability] special=${sp.itemId} user=${user.userId}`);
  return json(await today());
}

export default handle("availability", async (req) => {
  if (req.method === "GET") return json(await today(), { cache: "public, max-age=30" });
  if (req.method !== "POST") return methodNotAllowed("GET, POST");
  const user = await requireSuperAdmin(req);
  const body = await readJson(req, 4096);
  if ("special" in body) return setSpecial(body, user);
  if (!ITEM_IDS.has(body.itemId)) return error(400, "unknown item");
  if (typeof body.soldOut !== "boolean") return error(400, "soldOut must be true or false");
  const key = `${shopDay()}/${body.itemId}`;
  if (body.soldOut) {
    await store("availability").setJSON(key, { soldOut: true, by: "staff", at: new Date().toISOString() });
    // Counts per day for the weekly owner review ("sold out most often"): item ids and numbers only.
    const log = store("soldlog"), day = `day/${shopDay()}`, doc = (await log.get(day, { type: "json" })) ?? {};
    doc[body.itemId] = (doc[body.itemId] ?? 0) + 1;
    await log.setJSON(day, doc);
  }
  else await store("availability").delete(key);
  console.log(`[availability] ${body.itemId} soldOut=${body.soldOut} user=${user.userId}`);
  return json(await today());
});

export const config = { path: "/api/availability", method: ["GET", "POST"] };
