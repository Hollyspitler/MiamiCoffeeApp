// Example 1: estimate a drink's nutrition from USDA FoodData Central responses, the way the
// nutrition-estimate Function does: fetch each fdcId once (cache), sum recipe grams × per-100 g
// values, round calories the FDA way, and return a set_nutrition proposal (never a direct write).
// The fetch is mocked with responses in FDC's documented shape (no API key, no network).
// Run from the repo root: node knowledge/menu-data-nutrition/examples/01-estimate-from-fdc.mjs
import assert from "node:assert/strict";

// FDC /food/{fdcId} shape (SR Legacy): foodNutrients[].nutrient.id + amount per 100 g.
const FDC_RESPONSES = {
  171890: { fdcId: 171890, description: "Beverages, coffee, brewed, prepared with tap water", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008, unitName: "kcal" }, amount: 1 }, { nutrient: { id: 2000, unitName: "g" }, amount: 0 },
                    { nutrient: { id: 1057, unitName: "mg" }, amount: 40 }, { nutrient: { id: 1093, unitName: "mg" }, amount: 2 }] },
  171265: { fdcId: 171265, description: "Milk, whole, 3.25% milkfat", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008, unitName: "kcal" }, amount: 61 }, { nutrient: { id: 2000, unitName: "g" }, amount: 5.05 },
                    { nutrient: { id: 1057, unitName: "mg" }, amount: 0 }, { nutrient: { id: 1093, unitName: "mg" }, amount: 43 }] },
  169655: { fdcId: 169655, description: "Sugars, granulated", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008, unitName: "kcal" }, amount: 387 }, { nutrientId: 2000, value: 99.8 }, // flat shape also occurs
                    { nutrient: { id: 1093, unitName: "mg" }, amount: 1 }] },
};

let calls = 0;
const cache = new Map(); // stands in for the Netlify Blobs store "fdc"
async function getFood(fdcId) {
  if (cache.has(fdcId)) return cache.get(fdcId);
  calls++; // in production: fetch(`https://api.nal.usda.gov/fdc/v1/food/${fdcId}?api_key=${process.env.USDA_FDC_API_KEY}`)
  const food = FDC_RESPONSES[fdcId];
  if (!food) throw new Error(`FDC 404 for ${fdcId}`);
  cache.set(fdcId, food);
  return food;
}

const per100g = (food, id) => {
  const n = food.foodNutrients.find((x) => (x.nutrient?.id ?? x.nutrientId) === id);
  return n ? (n.amount ?? n.value ?? 0) : 0;
};
export const fdaRound = (kcal) => (kcal <= 50 ? Math.round(kcal / 5) * 5 : Math.round(kcal / 10) * 10);

async function estimate(recipe) {
  const t = { kcal: 0, sugar: 0, caffeine: 0, sodium: 0 };
  for (const { fdcId, grams } of recipe) {
    const f = await getFood(fdcId);
    t.kcal += (per100g(f, 1008) * grams) / 100;
    t.sugar += (per100g(f, 2000) * grams) / 100;
    t.caffeine += (per100g(f, 1057) * grams) / 100;
    t.sodium += (per100g(f, 1093) * grams) / 100;
  }
  return { kcalExact: +t.kcal.toFixed(1), calories: fdaRound(t.kcal), sugarG: Math.round(t.sugar),
           caffeineMg: Math.round(t.caffeine), sodiumMg: Math.round(t.sodium) };
}

// Cortadito 4 oz: 44 g espresso-strength coffee, 61 g whole milk, 8.4 g sugar (2 tsp). House recipe, to confirm.
const cortadito = await estimate([{ fdcId: 171890, grams: 44 }, { fdcId: 171265, grams: 61 }, { fdcId: 169655, grams: 8.4 }]);
// A café con leche 12 oz reuses the same three foods: no new FDC calls.
const conLeche = await estimate([{ fdcId: 171890, grams: 120 }, { fdcId: 171265, grams: 230 }, { fdcId: 169655, grams: 12.6 }]);

console.log("Cortadito 4 oz:", cortadito);
console.log("Café con leche 12 oz:", conLeche);
// Math: 0.44 + 37.21 + 32.51 = 70.2 kcal → 70; sugar 3.08 + 8.38 = 11.46 g → 11
assert.equal(cortadito.calories, 70);
assert.equal(cortadito.sugarG, Math.round(61 * 0.0505 + 8.4 * 0.998));
assert.equal(conLeche.calories, 190); // 1.2 + 140.3 + 48.8 = 190.3 → 190
assert.equal(calls, 3, "each fdcId fetched once, then served from cache");

// The proposal the Function returns. Staff confirm before status becomes "confirmed".
const proposal = {
  summary: "Estimate cortadito nutrition from USDA FDC (caffeine to come from the roaster)",
  operations: [{ op: "set_nutrition", itemId: "cortadito", sizeId: "4oz",
    values: { calories: cortadito.calories, sugarG: cortadito.sugarG },
    nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: [171890, 171265, 169655], estimatedAt: "2026-12-09" } }],
};
assert.equal(proposal.operations[0].nutritionSource.status, "estimated");
assert.ok(!("caffeineMg" in proposal.operations[0].values), "FDC brewed-coffee caffeine understates espresso: leave it to the roaster");
console.log(JSON.stringify(proposal, null, 2));
console.log("Credit: U.S. Department of Agriculture, Agricultural Research Service. FoodData Central (CC0).");
console.log("OK: 3 FDC calls for 2 recipes, FDA-rounded, proposal marked estimated.");
