// On-device search: parse plain-language queries (EN/ES) into filters, then filter the menu.
// No AI call, works offline. Run: node --test search-filter.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const menu = JSON.parse(readFileSync(new URL("menu.sample.json", import.meta.url), "utf8"));
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

const DIET = [["dairy-free", /\b(dairy[- ]?free|sin lacteos|sin leche)\b/], ["vegan", /\b(vegan|vegano|vegana)\b/],
  ["vegetarian", /\b(vegetarian|vegetariano|vegetariana)\b/], ["gluten-free", /\b(gluten[- ]?free|sin gluten)\b/],
  ["nut-free", /\b(nut[- ]?free|sin nueces|sin frutos secos)\b/]];
const CATEGORY = [["drinks", /\b(drinks?|bebidas?)\b/], ["food", /\b(food|comida|pastr(y|ies)|pasteles?)\b/]];
const TEMP = [["iced", /\b(iced|cold|frio|fria|helado)\b/], ["hot", /\b(hot|caliente)\b/]];

export function parseQuery(q) {
  let s = norm(q); const f = { diet: [] };
  for (const [d, re] of DIET) if (re.test(s)) { f.diet.push(d); s = s.replace(re, " "); }
  for (const [c, re] of CATEGORY) if (re.test(s)) { f.category = c; s = s.replace(re, " "); }
  for (const [t, re] of TEMP) if (re.test(s)) { f.temp = t; s = s.replace(re, " "); }
  const cal = s.match(/\b(?:under|below|less than|menos de|bajo)\s+(\d+)\s*(?:cal(?:ories|orias)?)?\b/);
  if (cal) { f.maxCal = Number(cal[1]); s = s.replace(cal[0], " "); }
  const text = s.replace(/\b(show me|muestrame|with|con|y|and|the|los|las)\b/g, " ").trim().replace(/\s+/g, " ");
  if (text) f.text = text;
  return f;
}

export function filterMenu(m, f) {
  return m.items.filter((it) => it.availability.status !== "hidden").flatMap((it) => {
    if (f.diet.some((d) => !it.dietary.includes(d))) return [];
    const isDrink = it.categoryId !== "food";
    if (f.category === "drinks" && !isDrink) return [];
    if (f.category === "food" && isDrink) return [];
    if (f.temp && !(it.temperature ?? []).includes(f.temp)) return [];
    if (f.text && !norm(`${it.name.en} ${it.name.es} ${it.description.en} ${it.description.es}`).includes(f.text)) return [];
    const sizes = it.sizes.filter((s) => f.maxCal == null || s.calories <= f.maxCal);
    return sizes.length ? [{ id: it.id, sizes: sizes.map((s) => `${s.id}: ${s.calories} Cal`) }] : [];
  });
}

test("EN and ES queries parse to the same filters", () => {
  const want = { diet: ["dairy-free"], category: "drinks", maxCal: 200 };
  assert.deepEqual(parseQuery("show me dairy-free drinks under 200 calories"), want);
  assert.deepEqual(parseQuery("bebidas sin lácteos menos de 200 calorías"), want);
});

test("dairy-free drinks under 200 calories → cold brew, all three sizes", () => {
  const r = filterMenu(menu, parseQuery("dairy-free drinks under 200 calories"));
  assert.deepEqual(r, [{ id: "cold-brew", sizes: ["12oz: 60 Cal", "16oz: 80 Cal", "24oz: 120 Cal"] }]);
});

test("raising the limit to 220 adds the lavender latte's 12 oz only", () => {
  const r = filterMenu(menu, parseQuery("dairy-free drinks under 220 calories"));
  assert.deepEqual(r.map((x) => x.id), ["lavender-latte", "cold-brew"]);
  assert.deepEqual(r[0].sizes, ["12oz: 210 Cal"]);
});

test("iced vegan → cold brew and the lavender latte", () => {
  assert.deepEqual(filterMenu(menu, parseQuery("iced vegan")).map((x) => x.id), ["lavender-latte", "cold-brew"]);
});

test("free text falls through to name/description search, accent-insensitive", () => {
  assert.deepEqual(filterMenu(menu, parseQuery("guayaba")).map((x) => x.id), ["guava-pastelito"]);
});
