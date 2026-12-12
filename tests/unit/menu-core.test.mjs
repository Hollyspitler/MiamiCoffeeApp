// Display logic (docs/05 §2) and on-device search (§3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  todaysSpecial, weekdayKey,
  formatPrice, calorieLabel, deltaLabel, calorieDelta, containsLine, mayContainLine, optionAllergenNote, buildTotals,
  buildSummary, itemState, parseQuery, filterItems, fdaRound, shopDay, itemDiff, lineDiff, STRINGS, dietItems, dairyFreeSwaps,
} from "../../public/js/menu-core.js";

const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const item = (id) => menu.items.find((i) => i.id === id);
const confirmed = (it) => ({ ...it, nutritionSource: { status: "confirmed", method: "supplier-spec", confirmedBy: "x", confirmedAt: "2026-12-09" } });
const withSizes = (cals) => confirmed({ ...item("cold-brew"), sizes: cals.map((c, i) => ({ id: `s${i}`, label: { en: "x", es: "x" }, price: 1, calories: c })) });

test("FDA calorie formats: one size, two sizes (slash), three or more (range)", () => {
  assert.equal(calorieLabel(withSizes([70])), "70 Cal");
  assert.equal(calorieLabel(withSizes([210, 270])), "210/270 Cal");
  assert.equal(calorieLabel(withSizes([60, 80, 120])), "60-120 Cal");
});

test("estimated nutrition is always marked, never shown as confirmed", () => {
  assert.equal(calorieLabel(item("lavender-latte")), "≈ 210/270 Cal (est.)");
  assert.equal(calorieLabel(item("guava-pastelito")), "290 Cal");
  assert.match(calorieLabel(item("cold-brew"), "es"), /\(est\.\)$/);
});

test("prices: $5.50 in English and Spanish, USD", () => {
  assert.equal(formatPrice(5.5, "en"), "$5.50");
  assert.equal(formatPrice(5.5, "es"), "$5.50");
});

test("FDA rounding: nearest 5 up to 50, nearest 10 above", () => {
  assert.deepEqual([3, 22, 48, 52, 286, 0].map(fdaRound), [5, 20, 50, 50, 290, 0]);
});

test("oat milk on a 16 oz ($6.50, 270 Cal) → $7.25 · 285 Cal", () => {
  const it = structuredClone(item("cafe-con-leche"));
  it.sizes[1].price = 6.5;
  const tot = buildTotals(menu, it, "16oz", { milk: ["oat-milk"], extras: [] });
  assert.equal(tot.price, 7.25);
  assert.equal(tot.calories, 285);
  assert.equal(buildSummary(tot, confirmed(it)), "$7.25 · 285 Cal · 192 mg caffeine");
  assert.deepEqual(tot.allergens, [], "oat milk replaces the dairy");
});

test("extra shot adds 64 mg caffeine; option deltas and allergen notes are in words", () => {
  const tot = buildTotals(menu, item("cortadito"), "4oz", { milk: ["whole-milk"], extras: ["extra-shot"] });
  assert.equal(tot.caffeineMg, 128 + 64);
  const almond = menu.modifierGroups.find((g) => g.id === "milk").options.find((o) => o.id === "almond-milk");
  assert.equal(optionAllergenNote(item("cortadito"), almond), "adds tree nuts; removes milk");
  assert.equal(optionAllergenNote(item("cortadito"), almond, "es"), "agrega frutos secos; quita leche");
  assert.equal(deltaLabel(calorieDelta(almond, "16oz")), "−80 Cal");
  assert.equal(deltaLabel(15), "+15 Cal");
});

test("guava cold foam keeps milk even with oat milk", () => {
  const tot = buildTotals(menu, item("cafe-con-leche"), "12oz", { milk: ["oat-milk"], extras: ["guava-cold-foam"] });
  assert.deepEqual(tot.allergens, ["milk"]);
});

test("allergen lines: Contains / May contain / none, EN and ES", () => {
  assert.equal(containsLine(item("guava-pastelito").allergens), "Contains: milk, eggs, wheat.".replace("milk, eggs, wheat", item("guava-pastelito").allergens.map((a) => STRINGS.en.allergens[a]).join(", ")));
  assert.equal(containsLine(["wheat", "milk", "eggs"], "es"), "Contiene: trigo, leche, huevo.");
  assert.equal(mayContainLine(item("guava-pastelito")), "May contain: tree nuts, sesame.");
  assert.equal(containsLine([]), "No major allergens in the recipe.");
  assert.equal(mayContainLine(item("cold-brew")), "");
});

test("menu statements and tax line exist in both languages", () => {
  assert.equal(STRINGS.en.fda1, "2,000 calories a day is used for general nutrition advice, but calorie needs vary.");
  assert.equal(STRINGS.en.fda2, "Additional nutrition information available upon request.");
  assert.equal(STRINGS.en.taxLine, "Prices don't include sales tax (7% in Miami-Dade).");
  for (const k of ["fda1", "fda2", "taxLine", "allergenNotice"]) assert.ok(STRINGS.es[k] && STRINGS.es[k] !== STRINGS.en[k], k);
  assert.deepEqual(Object.keys(STRINGS.es).sort(), Object.keys(STRINGS.en).sort(), "every string has a Spanish version");
});

test("sold out today (Blobs) wins over 'available'; seasonal window; hidden", () => {
  const now = new Date("2026-12-09T15:00:00Z");
  assert.equal(itemState(item("cortadito"), {}, now), "available");
  assert.equal(itemState(item("cortadito"), { cortadito: { soldOut: true } }, now), "sold-out");
  assert.equal(itemState(item("lavender-latte"), {}, new Date("2027-03-15T15:00:00Z")), "back-soon");
  assert.equal(itemState(item("lavender-latte"), {}, new Date("2026-11-15T15:00:00Z")), "hidden");
  assert.equal(itemState({ ...item("cortadito"), availability: { status: "hidden" } }, {}, now), "hidden");
});

test("shop day is Miami's date, not UTC", () => {
  assert.equal(shopDay(new Date("2026-12-10T03:30:00Z")), "2026-12-09"); // 10:30 pm in Miami
  assert.equal(shopDay(new Date("2026-12-10T05:30:00Z")), "2026-12-10");
});

test("search parser: English and Spanish give the same filters", () => {
  const want = { diet: ["dairy-free"], kind: "drinks", maxCal: 200 };
  assert.deepEqual(parseQuery("dairy-free drinks under 200 calories"), want);
  assert.deepEqual(parseQuery("bebidas sin lácteos menos de 200 calorías"), want);
  assert.deepEqual(parseQuery("iced vegan"), { diet: ["vegan"], temp: "iced" });
  assert.deepEqual(parseQuery("decaf"), { diet: [], caffeine: "none" });
  assert.deepEqual(parseQuery("guayaba"), { diet: [], text: "guayaba" });
});

test("filters: any size counts, and results say which sizes qualify", () => {
  const now = new Date("2026-12-09T15:00:00Z");
  const r = filterItems(menu, parseQuery("dairy-free drinks under 200 calories"), {}, now);
  const ids = r.map((x) => x.item.id);
  for (const id of ["cafecito", "cold-brew", "green-tea", "black-tea", "mango-tea", "bubbly-refresher"]) assert.ok(ids.includes(id), id);
  assert.ok(r.every((x) => !x.item.allergens.includes("milk") && x.item.dietary.includes("dairy-free") && x.sizes.every((s) => s.calories <= 200)), "dairy-free, drinks, every listed size at most 200");
  assert.ok(r.every((x) => menu.categories.find((c) => c.id === x.item.categoryId).kind === "drinks"));
  assert.deepEqual(r.find((x) => x.item.id === "cold-brew").sizes.map((s) => s.calories), [60, 80, 120]);
  const r220 = filterItems(menu, parseQuery("dairy-free drinks under 220 calories"), {}, now);
  assert.deepEqual(r220.find((x) => x.item.id === "lavender-latte").sizes.map((s) => s.id), ["12oz"]);
  const guava = filterItems(menu, parseQuery("guayaba"), {}, now).map((x) => x.item.id);
  assert.ok(guava.includes("guava-pastelito") && guava.includes("guava-lemonade") && guava.length > 3);
  const noMilkNuts = filterItems(menu, { allergenFree: ["milk", "tree-nuts"] }, {}, now).map((x) => x.item);
  assert.ok(noMilkNuts.length > 15 && noMilkNuts.every((i) => !i.allergens.includes("milk") && !i.allergens.includes("tree-nuts")));
  for (const id of ["cafecito", "lavender-latte", "cold-brew", "avocado-toast", "spanish-tortilla", "overnight-oats", "tropical-fruit-cup", "green-tea"]) assert.ok(noMilkNuts.some((i) => i.id === id), id);
  const frozenIds = filterItems(menu, parseQuery("frozen"), {}, now).map((x) => x.item.id);
  for (const id of ["frozen-caramel-coffee", "frozen-mocha", "frozen-vanilla-creme"]) assert.ok(frozenIds.includes(id), id);
  const kind = (id) => menu.categories.find((c) => c.id === id).kind;
  assert.ok(filterItems(menu, parseQuery("drinks"), {}, now).every((x) => kind(x.item.categoryId) === "drinks"));
  assert.ok(filterItems(menu, parseQuery("food"), {}, now).every((x) => kind(x.item.categoryId) === "food"));
});

test("diet sections: dairy-free and gluten-free come from tags; milk swaps only when they really remove all dairy", () => {
  assert.ok(dietItems(menu, "dairy-free").every((i) => !i.allergens.includes("milk")));
  assert.ok(dietItems(menu, "gluten-free").every((i) => !i.allergens.includes("wheat")));
  // The almond-orange muffin was tagged gluten-free but may contain wheat (shared oven): a claim we can't support.
  assert.ok(dietItems(menu, "gluten-free").every((i) => !(i.mayContain ?? []).includes("wheat") && !(i.sensitivities ?? []).includes("gluten") && !(i.mayContainSensitivities ?? []).includes("gluten")));
  assert.ok(!dietItems(menu, "gluten-free").some((i) => i.id === "almond-orange-muffin"));
  assert.doesNotMatch(item("almond-orange-muffin").name.en + item("almond-orange-muffin").name.es, /gluten/i, "no gluten claim in the muffin's name");
  assert.ok(dietItems(menu, "dairy-free").some((i) => i.categoryId === "breakfast"), "a dairy-free breakfast");
  const swaps = menu.items.filter((i) => dairyFreeSwaps(menu, i).length).map((i) => i.id);
  for (const id of ["cortadito", "cafe-con-leche", "frozen-mocha", "frozen-vanilla-creme", "iced-latte", "matcha-latte"]) assert.ok(swaps.includes(id), `${id} offers a dairy-free swap`);
  assert.ok(swaps.every((id) => item(id).allergens.every((a) => a === "milk")), "a swap is offered only when milk is the only thing in the way");
  assert.deepEqual(dairyFreeSwaps(menu, item("frozen-mocha"), "es"), ["Leche de avena", "Leche de almendra", "Leche de soya", "Leche de coco", "Leche de macadamia"]);
  assert.deepEqual(dairyFreeSwaps(menu, item("frozen-caramel-coffee")), [], "caramel sauce has cream: no swap claim");
  assert.deepEqual(dairyFreeSwaps(menu, item("guava-pastelito")), [], "wheat and eggs too: no swap claim");
});

test("frozen drinks: caramel, mocha and vanilla; oat milk makes the mocha dairy-free", () => {
  for (const id of ["frozen-caramel-coffee", "frozen-mocha", "frozen-vanilla-creme"]) assert.equal(item(id).categoryId, "frozen");
  const tot = buildTotals(menu, item("frozen-mocha"), "24oz", { "frozen-milk": ["oat-milk"], "frozen-addins": [] });
  assert.equal(tot.price, 8);
  assert.equal(tot.calories, 415);
  assert.deepEqual(tot.allergens, []);
  const cream = buildTotals(menu, item("frozen-mocha"), "16oz", { "frozen-milk": ["oat-milk"], "frozen-addins": ["whipped-cream"] });
  assert.deepEqual(cream.allergens, ["milk"], "whipped cream adds milk back");
  assert.equal(buildTotals(menu, item("frozen-vanilla-creme"), "16oz", { "frozen-milk": ["whole-milk"], "frozen-addins": ["espresso-shot"] }).caffeineMg, 64);
});

test("item diff and raw diff for the review card", () => {
  const after = structuredClone(menu);
  after.items[0].sizes[0].price = 4;
  after.items.push({ ...item("cold-brew"), id: "new-thing", name: { en: "New thing", es: "Cosa nueva" } });
  const lines = itemDiff(menu, after).map((l) => l.text);
  assert.ok(lines.includes("+ New thing $5.50–$6.50 · ≈ 60-120 Cal (est.)"), lines.join("\n"));
  assert.ok(lines.some((l) => l === "~ Cortadito: 4 oz $3.75 → $4.00"), lines.join("\n"));
  const raw = lineDiff('{\n  "a": 1,\n  "b": 2\n}', '{\n  "a": 1,\n  "b": 3\n}');
  assert.equal(raw, '  {\n    "a": 1,\n-   "b": 2\n+   "b": 3\n  }');
});

test("grilled cheese, burrito, empanada, teas and bubbly refreshers", () => {
  const gc = item("grilled-cheese");
  const both = buildTotals(menu, gc, "each", { "grilled-cheese-addons": ["add-bacon", "add-tomato"] });
  assert.equal(both.price, 9, "bacon and tomato are $1 each");
  const bacon = menu.modifierGroups.find((g) => g.id === "grilled-cheese-addons").options.find((o) => o.id === "add-bacon");
  assert.equal(optionAllergenNote(gc, bacon), "not vegetarian");
  assert.equal(optionAllergenNote(gc, bacon, "es"), "no es vegetariano");
  const burrito = item("breakfast-burrito");
  assert.equal(buildTotals(menu, burrito, "each").price, 7.5, "egg & cheese is the default");
  assert.equal(buildTotals(menu, burrito, "each", { "burrito-filling": ["sausage"] }).price, 8.5);
  assert.deepEqual(buildTotals(menu, item("empanada"), "each", { "empanada-filling": ["ham-cheese"] }).allergens, ["milk", "eggs", "wheat"]);
  for (const id of ["green-tea", "black-tea", "mango-tea"]) assert.deepEqual(item(id).temperature, ["hot", "iced"]);
  const mix = buildTotals(menu, item("bubbly-refresher"), "24oz", { "refresher-flavors": ["grape", "strawberry"] });
  assert.equal(mix.price, 5.75, "mixing flavors is free");
  assert.equal(mix.caffeineMg, null);
  assert.ok(dietItems(menu, "gluten-free").some((i) => i.id === "bubbly-refresher"));
});

test("today's special: weekly pick by Miami weekday, staff override wins, sold-out or unknown items are hidden", () => {
  const sun = new Date("2026-12-13T15:00:00Z"), sat = new Date("2026-12-12T15:00:00Z");
  assert.equal(weekdayKey(sun), "sun");
  assert.equal(weekdayKey(new Date("2026-12-13T03:00:00Z")), "sat", "10 p.m. Saturday in Miami is still Saturday");
  assert.equal(todaysSpecial(menu, null, {}, sun).item.id, menu.dailySpecials.sun.itemId);
  assert.equal(todaysSpecial(menu, null, {}, sat).note.es, menu.dailySpecials.sat.note.es);
  const o = todaysSpecial(menu, { itemId: "cafecito", note: { en: "Hi", es: "Hola" } }, {}, sun);
  assert.equal(o.item.id, "cafecito");
  assert.equal(o.note.es, "Hola");
  assert.equal(todaysSpecial(menu, { itemId: "cafecito" }, { cafecito: { soldOut: true } }, sun), null);
  assert.equal(todaysSpecial(menu, { itemId: "ghost" }, {}, sun), null);
  assert.equal(todaysSpecial({ ...menu, dailySpecials: undefined }, null, {}, sun), null);
  for (const d of ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]) assert.ok(menu.dailySpecials[d], `${d} has a special`);
});
