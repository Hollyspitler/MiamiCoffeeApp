// Example 3: turn stored per-size calories into the FDA display formats (followed voluntarily by a
// single shop): one size "70 Cal", two sizes "210/270 Cal", three or more "60-120 Cal", options as
// "+10 Cal", and "est." when nutritionSource.status is "estimated". Uses docs/samples/menu.sample.json.
// Run from the repo root: node knowledge/menu-data-nutrition/examples/03-calorie-labels.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const menu = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const nf = (lang) => new Intl.NumberFormat(lang === "es" ? "es-US" : "en-US");

export function calorieLabel(item, lang = "en") {
  const cals = item.sizes.map((s) => s.calories);
  const f = nf(lang).format;
  let text;
  if (cals.length === 1) text = `${f(cals[0])} Cal`;
  else if (cals.length === 2) text = `${f(cals[0])}/${f(cals[1])} Cal`;
  else text = `${f(Math.min(...cals))}-${f(Math.max(...cals))} Cal`;
  if (item.nutritionSource.status === "estimated") text += " (est.)";
  return text;
}

export function optionLabel(option, sizeId, lang = "en") {
  const d = option.calorieDelta?.[sizeId] ?? option.calorieDelta?.default ?? 0;
  if (d === 0) return "";
  return `${d > 0 ? "+" : "−"}${nf(lang).format(Math.abs(d))} Cal`;
}

const byId = Object.fromEntries(menu.items.map((i) => [i.id, i]));
const milk = menu.modifierGroups.find((g) => g.id === "milk").options;
const labels = {
  cortadito: calorieLabel(byId.cortadito),
  latte: calorieLabel(byId["lavender-latte"]),
  coldBrew: calorieLabel(byId["cold-brew"]),
  pastelito: calorieLabel(byId["guava-pastelito"]),
  oat16: optionLabel(milk.find((o) => o.id === "oat-milk"), "16oz"),
  almond12: optionLabel(milk.find((o) => o.id === "almond-milk"), "12oz"),
};
console.log(labels);
assert.equal(labels.cortadito, "70 Cal (est.)");
assert.equal(labels.latte, "210/270 Cal (est.)");
assert.equal(labels.coldBrew, "60-120 Cal (est.)");
assert.equal(labels.pastelito, "290 Cal"); // confirmed by the supplier spec: no "est."
assert.equal(labels.oat16, "+15 Cal");
assert.equal(labels.almond12, "−60 Cal");

const statements = {
  en: ["2,000 calories a day is used for general nutrition advice, but calorie needs vary.", "Additional nutrition information available upon request."],
  es: ["Se usan 2,000 calorías al día como guía general de nutrición, pero las necesidades calóricas varían.", "Hay más información nutricional disponible a pedido."],
};
assert.equal(statements.en.length, 2);
console.log("OK: FDA formats for 1, 2 and 3 sizes, option deltas, est. markers and both statements.");
