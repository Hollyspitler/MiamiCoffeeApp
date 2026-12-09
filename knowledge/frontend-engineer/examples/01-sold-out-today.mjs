// Example 1: "sold out today". Compute the shop-day key in Miami time (whatever the phone's zone),
// then merge GET /api/availability over menu.json's availability.status. If the request fails,
// show the menu as built (no badges) rather than an error.
// Run (any TZ): TZ=Europe/Madrid node knowledge/frontend-engineer/examples/01-sold-out-today.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SHOP_TZ = "America/New_York";
export function shopDay(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export async function withAvailability(menu, fetchFn, now = new Date()) {
  let today = {};
  try {
    const res = await fetchFn("/api/availability");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    if (body.date === shopDay(now)) today = body.items ?? {}; // ignore a stale day
  } catch { /* offline or Function down: keep menu.json's status */ }
  return menu.items.map((it) => ({
    id: it.id,
    soldOut: today[it.id]?.soldOut ?? it.availability.status === "sold-out",
  }));
}

// 2026-12-10 03:30 UTC is still Dec 9 in Miami (EST, UTC-5) but Dec 10 in Madrid.
assert.equal(shopDay(new Date("2026-12-10T03:30:00Z")), "2026-12-09");
assert.equal(shopDay(new Date("2026-12-10T05:30:00Z")), "2026-12-10");
assert.equal(shopDay(new Date("2026-07-01T03:30:00Z")), "2026-06-30"); // EDT, UTC-4

const menu = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const now = new Date("2026-12-09T15:00:00Z");
const ok = (body) => async () => ({ ok: true, json: async () => body });

const live = await withAvailability(menu, ok({ date: "2026-12-09", items: { "cold-brew": { soldOut: true, by: "staff", at: "2026-12-09T14:50:00Z" }, "guava-pastelito": { soldOut: false } } }), now);
assert.deepEqual(Object.fromEntries(live.map((x) => [x.id, x.soldOut])), { cortadito: false, "lavender-latte": false, "cold-brew": true, "guava-pastelito": false });

const stale = await withAvailability(menu, ok({ date: "2026-12-08", items: { "cold-brew": { soldOut: true } } }), now);
assert.equal(stale.find((x) => x.id === "cold-brew").soldOut, false, "yesterday's flags don't carry over");

const offline = await withAvailability(menu, async () => { throw new TypeError("Failed to fetch"); }, now);
assert.equal(offline.find((x) => x.id === "guava-pastelito").soldOut, true, "falls back to menu.json status");
console.log(`OK (process TZ=${process.env.TZ ?? "system"}): shop-day key in Miami time; live, stale and offline cases merged correctly`);
