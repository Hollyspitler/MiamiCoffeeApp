// Estimate calories, sugar and caffeine for a drink recipe from USDA FoodData Central (FDC) values,
// then round calories the FDA way. The per-100 g numbers below were read from the FDC records on
// 2026-12-09 (links in docs/01). In production the Netlify Function fetches them with the API key.
// Run: node estimate-nutrition.mjs
import assert from "node:assert/strict";

// FDC nutrient ids: 1008 Energy (kcal), 2000 Total sugars (g), 1057 Caffeine (mg)
export const FDC = {
  171890: { name: "Beverages, coffee, brewed, prepared with tap water (SR Legacy)", per100g: { 1008: 1, 2000: 0, 1057: 40 }, gPerFlOz: 237 / 8 },
  171265: { name: "Milk, whole, 3.25% milkfat (SR Legacy)", per100g: { 1008: 61, 2000: 5.05, 1057: 0 }, gPerFlOz: 30.5 },
  169655: { name: "Sugars, granulated (SR Legacy)", per100g: { 1008: 387, 2000: 99.8, 1057: 0 }, gPerTsp: 4.2 },
};

/** FDA 21 CFR 101.11: nearest 5-cal increment up to 50 cal, nearest 10 above 50. */
export const fdaRound = (kcal) => (kcal <= 50 ? Math.round(kcal / 5) * 5 : Math.round(kcal / 10) * 10);

export function estimate(recipe) {
  let kcal = 0, sugar = 0, caffeine = 0;
  for (const { fdcId, grams } of recipe) {
    const f = FDC[fdcId].per100g;
    kcal += (f[1008] * grams) / 100; sugar += (f[2000] * grams) / 100; caffeine += (f[1057] * grams) / 100;
  }
  return { kcalExact: +kcal.toFixed(1), calories: fdaRound(kcal), sugarG: Math.round(sugar), caffeineMg: Math.round(caffeine),
           nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: [...new Set(recipe.map((r) => r.fdcId))].map(Number) } };
}

const flOz = (id, oz) => ({ fdcId: id, grams: FDC[id].gPerFlOz * oz });
const tsp = (n) => ({ fdcId: 169655, grams: FDC[169655].gPerTsp * n });

// Cold brew 12 oz: ~10 fl oz coffee concentrate+water after ice displacement, 3.5 tsp sugar (house recipe, to confirm)
const coldBrew12 = estimate([flOz(171890, 10), tsp(3.5)]);
// Cortadito 4 oz: ~1.5 fl oz espresso-strength coffee (brewed values understate espresso caffeine: see note), 2 fl oz whole milk, 2 tsp sugar
const cortadito = estimate([flOz(171890, 1.5), flOz(171265, 2), tsp(2)]);

console.log("Cold brew 12 oz:", coldBrew12);
console.log("Cortadito 4 oz:", cortadito);

assert.equal(fdaRound(47), 45); assert.equal(fdaRound(48), 50); assert.equal(fdaRound(64), 60); assert.equal(fdaRound(215), 220);
assert.equal(coldBrew12.calories, 60);  // 3.0 (coffee) + 56.9 (sugar) = 59.9 → 60
assert.equal(cortadito.calories, 70);   // 0.4 + 37.2 + 32.5 = 70.1 → 70
assert.equal(coldBrew12.caffeineMg, 119);   // 296 g × 40 mg/100 g = 118.5 → 119 (brewed-coffee basis)
assert.equal(cortadito.caffeineMg, 18);     // far below a real double espresso (~128 mg in the sample): see NOTE
console.log("OK: estimates computed from FDC per-100g values and FDA-rounded.");
console.log("NOTE: FDC 'brewed coffee' caffeine (40 mg/100 g) understates cold brew concentrate and espresso;");
console.log("      use the roaster's lab caffeine figure, and keep status 'estimated' until staff confirm.");
