// USDA FoodData Central (https://fdc.nal.usda.gov/api-guide). Key in USDA_FDC_API_KEY, sent as a
// header so it never appears in URLs or logs. Each fdcId is cached in Blobs ("fdc") to stay far below
// 1,000 requests per hour. Data is public domain (CC0 1.0); the app credits FoodData Central.
import { store } from "./stores.mjs";
import { HttpError, requireEnv } from "./http.mjs";
import { fdaRound } from "../../../public/js/menu-core.js";

let fetchImpl = (...a) => fetch(...a);
export const setFdcFetch = (f) => { fetchImpl = f; };

// Nutrient ids → our fields. Energy falls back to the Atwater values Foundation foods use.
const ENERGY = [1008, 2048, 2047];
const FIELDS = {
  totalFatG: 1004, saturatedFatG: 1258, transFatG: 1257, cholesterolMg: 1253, sodiumMg: 1093,
  totalCarbohydrateG: 1005, fiberG: 1079, proteinG: 1003,
};
const SUGARS = 2000, CAFFEINE = 1057;

export async function getFoods(ids) {
  const cache = store("fdc"), out = new Map(), missing = [];
  for (const id of ids) {
    const hit = await cache.get(String(id), { type: "json" });
    if (hit) out.set(id, hit); else missing.push(id);
  }
  if (missing.length) {
    const { USDA_FDC_API_KEY } = requireEnv("USDA_FDC_API_KEY");
    const res = await fetchImpl(`https://api.nal.usda.gov/fdc/v1/foods?format=full&fdcIds=${missing.join(",")}`, {
      headers: { "X-Api-Key": USDA_FDC_API_KEY, Accept: "application/json" },
    });
    if (res.status === 429) throw new HttpError(429, "USDA's hourly limit was reached. Try again in an hour.");
    if (!res.ok) { console.error(`[fdc] lookup failed status=${res.status}`); throw new HttpError(502, `USDA FoodData Central lookup failed (${res.status}).`); }
    for (const food of await res.json()) {
      const slim = { fdcId: food.fdcId, description: food.description, dataType: food.dataType,
        nutrients: Object.fromEntries((food.foodNutrients ?? []).map((n) => [n.nutrient?.id ?? n.nutrientId, n.amount ?? n.value ?? 0])) };
      out.set(food.fdcId, slim);
      await cache.setJSON(String(food.fdcId), slim);
    }
  }
  const notFound = ids.filter((id) => !out.has(id));
  if (notFound.length) throw new HttpError(400, `Not found in FoodData Central: ${notFound.join(", ")}`);
  return out;
}

// ingredients: [{ fdcId, grams }] → per-serving values. Calories FDA-rounded; caffeine only if asked,
// because FDC "brewed coffee" badly understates espresso (use the roaster's figure instead).
export function estimateServing(ingredients, foods, { includeCaffeine = false } = {}) {
  let kcal = 0, sugar = 0, caffeine = 0;
  const totals = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, 0]));
  for (const { fdcId, grams } of ingredients) {
    const n = foods.get(fdcId).nutrients, f = grams / 100;
    kcal += (ENERGY.map((id) => n[id]).find((v) => v != null) ?? 0) * f;
    sugar += (n[SUGARS] ?? 0) * f;
    caffeine += (n[CAFFEINE] ?? 0) * f;
    for (const [k, id] of Object.entries(FIELDS)) totals[k] += (n[id] ?? 0) * f;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return {
    kcalExact: r1(kcal), calories: fdaRound(kcal), sugarG: Math.round(sugar),
    ...(includeCaffeine ? { caffeineMg: Math.round(caffeine) } : {}),
    nutrition: Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, k.endsWith("Mg") ? Math.round(v) : r1(v)])),
  };
}
