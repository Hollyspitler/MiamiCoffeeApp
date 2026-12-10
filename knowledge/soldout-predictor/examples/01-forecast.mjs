// Run from the repo root: node knowledge/soldout-predictor/examples/01-forecast.mjs
import assert from "node:assert/strict";
export function forecast(history, { minObs = 4, threshold = 0.5 } = {}) {
  const by = new Map();
  for (const day of history) {
    const wd = new Date(`${day.date}T12:00:00Z`).getUTCDay();
    for (const id of day.itemIds) { const k = `${id}|${wd}`; const v = by.get(k) ?? { sold: 0, obs: 0 }; v.sold++; by.set(k, v); }
  }
  const days = new Map();
  for (const d of history) { const wd = new Date(`${d.date}T12:00:00Z`).getUTCDay(); days.set(wd, (days.get(wd) ?? 0) + 1); }
  return [...by].map(([k, v]) => { const [id, wd] = k.split("|"); return { id, weekday: Number(wd), sold: v.sold, obs: days.get(Number(wd)) }; })
    .filter((r) => r.obs >= minObs && r.sold / r.obs >= threshold);
}
const sats = ["2026-11-14", "2026-11-21", "2026-11-28", "2026-12-05"];
const history = sats.map((date, i) => ({ date, itemIds: i === 1 ? [] : ["guava-pastelito"] }));
const out = forecast(history);
assert.deepEqual(out, [{ id: "guava-pastelito", weekday: 6, sold: 3, obs: 4 }]);
console.log("OK: guava-pastelito sold out 3 of the last 4 Saturdays → suggest baking more (owner decides)");
