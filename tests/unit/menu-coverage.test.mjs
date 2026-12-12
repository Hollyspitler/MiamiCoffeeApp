// The expanded menu (80 items): data quality, three languages, illustrations, and Allergy Safe Mode against EVERY item,
// EVERY option combination, EVERY one of the nine allergens and the sixteen sensitivities (one at a time).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { ALLERGENS, SENSITIVITIES, AVOIDABLE, allergyCheck, buildTotals, groupsById, hasForbiddenClaim, fdaRound, calorieLabel, itemText } from "../../public/js/menu-core.js";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const menu = JSON.parse(read("data/menu.json"));
const groups = groupsById(menu);
const copy = (it) => [it.name, it.description, it.photo?.alt].flatMap((t) => (t ? Object.values(t) : []));

test("menu: 60 to 130 items, every category used, validates (schema + semantic checks)", () => {
  assert.ok(menu.items.length >= 60 && menu.items.length <= 130, `${menu.items.length} items`);
  const v = validateMenu(menu);
  assert.deepEqual(v.errors, []);
  for (const c of menu.categories) assert.ok(menu.items.some((i) => i.categoryId === c.id), `category ${c.id} has items`);
  for (const id of ["iced-latte", "iced-cafe-con-leche", "iced-colada", "iced-mocha", "vietnamese-iced-coffee", "cold-brew", "matcha-latte", "chai-latte", "hibiscus-iced-tea", "guava-lemonade",
    "passion-fruit-lemonade", "mango-refresher", "mamey-batido", "mango-smoothie", "strawberry-banana-smoothie", "papaya-batido", "fresh-orange-juice", "carrot-orange-juice", "hot-chocolate", "cuban-chocolate",
    "kids-hot-chocolate", "chocolate-chip-cookie", "oatmeal-raisin-cookie", "guava-cream-cheese-cookie", "galletas-cubanas", "glazed-donut", "guava-filled-donut", "dulce-de-leche-donut", "chocolate-donut",
    "butter-croissant", "ham-cheese-croissant", "guava-only-pastelito", "guava-pastelito", "beef-pastelito", "coconut-pastelito", "cuban-toast", "empanada", "blueberry-muffin", "vegan-banana-bread", "flan",
    "tres-leches-cup", "cuban-sandwich", "medianoche", "bikini-sandwich"]) assert.ok(menu.items.some((i) => i.id === id), `item ${id}`);
});

test("every item: English, Spanish and Kreyòl (draft) names and descriptions; options too", () => {
  assert.equal(menu.htDraft, true, "Kreyòl is marked as a draft until a native speaker reviews it");
  for (const c of menu.categories) assert.ok(c.name.en && c.name.es && c.name.ht, `category ${c.id}`);
  for (const it of menu.items) {
    for (const k of ["name", "description"]) for (const l of ["en", "es", "ht"]) assert.ok(it[k][l]?.length > 1, `${it.id}.${k}.${l}`);
    assert.notEqual(it.name.ht, undefined);
    for (const sz of it.sizes) assert.ok(sz.label.ht, `${it.id}/${sz.id} size label ht`);
  }
  for (const g of menu.modifierGroups) {
    assert.ok(g.name.ht, `group ${g.id}`);
    for (const o of g.options) assert.ok(o.name.ht, `option ${g.id}/${o.id}`);
  }
  for (const m of [...Object.values(menu.dailySpecials), ...Object.values(menu.weatherPicks)]) assert.ok(m.note.en && m.note.es && m.note.ht);
});

test("every item has an original illustration with alt text in three languages, marked 'real photo coming'", () => {
  for (const it of menu.items) {
    assert.ok(it.photo, `${it.id} photo`);
    assert.equal(it.photo.illustration, true, it.id);
    assert.equal(it.photo.src, `/images/menu/${it.id}.svg`);
    assert.ok(existsSync(new URL(`../../public${it.photo.src}`, import.meta.url)), `${it.id} svg exists`);
    assert.match(it.photo.alt.en, /^Illustration: .+ Real photo coming\.$/);
    assert.match(it.photo.alt.es, /^Ilustración: .+ Foto real próximamente\.$/);
    assert.match(it.photo.alt.ht, /^Ilistrasyon: .+ Foto reyèl la ap vini\.$/);
    const svg = read(`public${it.photo.src}`);
    assert.match(svg, /<title id="t">Illustration: /);
    assert.match(svg, /real photo coming/i);
    assert.ok(!/https?:\/\//.test(svg.replace('xmlns="http://www.w3.org/2000/svg"', "")), `${it.id}: no external references`);
    assert.ok(!/<image|<script|href=/i.test(svg), `${it.id}: no embedded photos or scripts`);
  }
  const ph = read("docs/placeholders.md");
  assert.match(ph, /Illustration – real photo coming/);
  assert.match(ph, /public\/images\/menu/);
});

test("labeling data: FDA-rounded estimated calories, valid allergen ids, caffeine on coffee and tea, sensible prices", () => {
  for (const it of menu.items) {
    if (it.nutritionSource.status === "confirmed") assert.ok(it.nutritionSource.confirmedBy, `${it.id} confirmed by the owner`);
    else assert.equal(it.nutritionSource.status, "estimated", `${it.id} stays estimated until the owner confirms`);
    assert.equal(it.allergensReviewed, undefined, `${it.id}: only the owner sets allergensReviewed`);
    for (const a of [...it.allergens, ...(it.mayContain ?? [])]) assert.ok(ALLERGENS.includes(a), `${it.id} ${a}`);
    for (const a of [...(it.sensitivities ?? []), ...(it.mayContainSensitivities ?? [])]) assert.ok(SENSITIVITIES.includes(a), `${it.id} ${a}`);
    for (const sz of it.sizes) {
      assert.equal(sz.calories, fdaRound(sz.calories), `${it.id}/${sz.id} ${sz.calories} Cal is FDA-rounded`);
      assert.ok(sz.price >= 1.5 && sz.price <= 15, `${it.id}/${sz.id} price ${sz.price}`);
    }
    if (it.nutritionSource.status === "estimated") assert.match(calorieLabel(it, "en"), /≈ .*\(est\.\)/, `${it.id} shows "estimated"`);
    if (it.allergens.includes("wheat")) assert.ok((it.sensitivities ?? []).includes("gluten"), `${it.id} wheat → gluten`);
    // Caffeinated drinks list caffeine as a sensitivity and give mg.
    if (it.sizes.some((s) => s.caffeineMg > 0)) assert.ok(it.sensitivities.includes("caffeine"), `${it.id} caffeine`);
    // Bakery shares equipment: an honest "may contain" line exists.
    if (["cookies", "donuts"].includes(it.categoryId)) assert.ok((it.mayContain ?? []).length > 0, `${it.id} may-contain line`);
    // No claim we can't support: no "nut-free" or "gluten-free" tag on anything baked or milk-swappable.
    if (["cookies", "donuts", "pastries", "desserts", "sandwiches"].includes(it.categoryId)) assert.ok(!it.dietary.some((d) => /^(gluten|nut)-free$/.test(d)), `${it.id} diet tags`);
  }
  for (const id of ["iced-latte", "iced-mocha", "chai-latte", "hot-chocolate", "kids-chocolate-milk"]) assert.ok(menu.items.find((i) => i.id === id).sensitivities.length > 0);
  assert.ok(menu.items.find((i) => i.id === "coconut-cream-cold-brew").sensitivities.includes("coconut"));
  assert.ok(menu.items.find((i) => i.id === "chai-latte").sensitivities.includes("cinnamon"));
  assert.ok(menu.items.find((i) => i.id === "strawberry-banana-smoothie").sensitivities.includes("strawberry"));
});

test("options and swaps: every option has valid allergen ids; milk swaps really remove milk and add what they say", () => {
  for (const g of menu.modifierGroups) for (const o of g.options) {
    for (const a of [...(o.allergens ?? []), ...(o.removesAllergens ?? [])]) assert.ok(ALLERGENS.includes(a), `${g.id}/${o.id} ${a}`);
    for (const a of [...(o.sensitivities ?? []), ...(o.mayContainSensitivities ?? [])]) assert.ok(SENSITIVITIES.includes(a), `${g.id}/${o.id} ${a}`);
  }
  const almond = groups.get("milk").options.find((o) => o.id === "almond-milk");
  assert.deepEqual(almond.allergens, ["tree-nuts"]);
  assert.deepEqual(almond.removesAllergens, ["milk"]);
  const latte = menu.items.find((i) => i.id === "iced-latte");
  const totals = buildTotals(menu, latte, "16oz", { milk: ["almond-milk"], extras: [] });
  assert.ok(!totals.allergens.includes("milk") && totals.allergens.includes("tree-nuts"));
});

// Every ordering of every item: each single-choice group picks one option (or none if optional); multi-choice groups add nothing.
function selections(item) {
  let combos = [{}];
  for (const gid of item.modifierGroupIds ?? []) {
    const g = groups.get(gid);
    if (g.selection !== "single") { combos = combos.map((c) => ({ ...c, [gid]: [] })); continue; }
    const picks = [...(g.min === 0 ? [[]] : []), ...g.options.filter((o) => o.available !== false).map((o) => [o.id])];
    combos = combos.flatMap((c) => picks.map((p) => ({ ...c, [gid]: p })));
  }
  return combos;
}
const has = (tot, a) => tot.allergens.includes(a) || tot.sensitivities.includes(a);

test("Allergy Safe Mode: every item × every option combination × all 9 allergens and 16 sensitivities", () => {
  let checks = 0;
  for (const A of AVOIDABLE) {
    for (const it of menu.items) {
      const chk = allergyCheck(menu, it, [A]);
      const combos = selections(it).flatMap((sel) => it.sizes.map((sz) => buildTotals(menu, it, sz.id, sel)));
      const possible = combos.some((tot) => !has(tot, A));
      checks++;
      assert.equal(chk.status === "contains", !possible, `${it.id} avoiding ${A}: status ${chk.status}`);
      // "ok" means the recipe as listed, with default options, has none of it and the item does not even "may contain" it.
      if (chk.status === "ok") {
        assert.ok(![...it.allergens, ...(it.sensitivities ?? [])].includes(A), `${it.id}/${A}`);
        assert.ok(![...(it.mayContain ?? []), ...(it.mayContainSensitivities ?? [])].includes(A), `${it.id}/${A} may contain`);
      }
      // Whatever the recipe lists is never reported as absent.
      if ([...it.allergens, ...(it.sensitivities ?? [])].includes(A)) assert.ok(chk.base.includes(A) && chk.status !== "ok", `${it.id}/${A}`);
      // Shared-equipment risk stays visible as "ask", never hidden and never "ok".
      if (chk.status !== "contains" && [...(it.mayContain ?? []), ...(it.mayContainSensitivities ?? [])].includes(A)) assert.equal(chk.status, "ask", `${it.id}/${A}`);
    }
  }
  assert.ok(checks >= AVOIDABLE.length * 60, `${checks} item × allergen checks`);
});

test("Allergy Safe Mode: every individual option is flagged for the allergen it adds (all 25)", () => {
  for (const A of AVOIDABLE) for (const it of menu.items) {
    const chk = allergyCheck(menu, it, [A]);
    for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid).options) {
      const adds = [...(o.allergens ?? []), ...(o.sensitivities ?? [])].includes(A);
      assert.equal(chk.avoidOptions.some((x) => x.groupId === gid && x.optionId === o.id), adds && o.available !== false, `${it.id}/${gid}/${o.id} for ${A}`);
    }
  }
});

test("customer-facing copy in all three languages never uses a forbidden claim (safe, allergen-free, X-free)", () => {
  const texts = [];
  for (const it of menu.items) texts.push(...copy(it));
  for (const c of menu.categories) texts.push(...Object.values(c.name));
  for (const g of menu.modifierGroups) { texts.push(...Object.values(g.name)); for (const o of g.options) texts.push(...Object.values(o.name)); }
  for (const m of [...Object.values(menu.dailySpecials), ...Object.values(menu.weatherPicks)]) texts.push(...Object.values(m.note));
  for (const t of texts) assert.equal(hasForbiddenClaim(t), false, t);
  assert.ok(texts.length > 600);
  assert.equal(itemText(menu.items[0].name, "ht"), menu.items[0].name.ht);
});

test("specials and weather picks use the new items and exist on the menu", () => {
  const ids = new Set(menu.items.map((i) => i.id));
  const used = [...Object.values(menu.dailySpecials), ...Object.values(menu.weatherPicks)].map((s) => s.itemId);
  for (const id of used) assert.ok(ids.has(id), id);
  const old = new Set(["cortadito", "guava-pastelito", "cuban-toast"]);
  assert.ok(used.filter((id) => !old.has(id)).length >= 6, "most picks are the new items");
  assert.equal(menu.dailySpecials.sat.itemId, "medianoche");
});
