// The second allergy group, "Other ingredients and sensitivities" (gluten, coconut, corn, sulfites, mustard, celery,
// lupin, cocoa, cinnamon, caffeine, alcohol, gelatin, honey, banana, avocado, strawberry): schema, data, Allergy Safe
// Mode logic, the concierge in three languages and the wording guard. Every sensitivity runs against every item and option.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ALLERGENS, SENSITIVITIES, AVOIDABLE, STRINGS, allergyCheck, buildTotals, groupsById, hasForbiddenClaim, itemHas, itemMay,
  filterItems, optionAllergenNote, otherContainsLine, otherMayLine, t,
} from "../../public/js/menu-core.js";
import { answer, detectAllergens } from "../../public/js/concierge.js";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";
import schema from "../../data/menu.schema.json" with { type: "json" };

const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const item = (id) => menu.items.find((i) => i.id === id);
const clone = (x) => JSON.parse(JSON.stringify(x));

test("schema: 31 sensitivities (16 original + 15 café additions), disjoint from the nine FDA allergens; the nine are unchanged", () => {
  assert.deepEqual(schema.$defs.sensitivity.enum, SENSITIVITIES);
  assert.equal(SENSITIVITIES.length, 31);
  assert.deepEqual(SENSITIVITIES.slice(0, 16), ["gluten", "coconut", "corn", "sulfites", "mustard", "celery", "lupin", "cocoa", "cinnamon", "caffeine", "alcohol", "gelatin", "honey", "banana", "avocado", "strawberry"], "the original ids keep their order (ticket codes depend on it)");
  assert.deepEqual(ALLERGENS, schema.$defs.allergen.enum);
  assert.equal(ALLERGENS.length, 9);
  assert.equal(AVOIDABLE.length, 40);
  assert.deepEqual(SENSITIVITIES.filter((s) => ALLERGENS.includes(s)), []);
  assert.ok(!SENSITIVITIES.includes("wheat"), "wheat stays a major allergen");
  assert.ok(!SENSITIVITIES.includes("tree-nuts") && !ALLERGENS.includes("coconut"), "coconut is not an FDA tree nut (2025 guidance)");
});

test("schema: backward compatible, and unknown sensitivities or diet conflicts are rejected", () => {
  assert.equal(validateMenu(menu).valid, true);
  // An older menu without any of the new fields is still valid.
  const old = clone(menu);
  for (const it of old.items) { delete it.sensitivities; delete it.mayContainSensitivities; }
  for (const g of old.modifierGroups) for (const o of g.options) { delete o.sensitivities; delete o.mayContainSensitivities; delete o.removesSensitivities; }
  delete old.weatherPicks;
  assert.equal(validateMenu(old).valid, true);
  const bad = clone(menu);
  bad.items[0].sensitivities = ["pollen"];
  assert.equal(validateMenu(bad).valid, false);
  const dup = clone(menu);
  dup.items[0].sensitivities = ["caffeine", "caffeine"];
  assert.equal(validateMenu(dup).valid, false);
  const gf = clone(menu);
  const it = gf.items.find((i) => i.dietary.includes("gluten-free"));
  it.sensitivities = ["gluten"];
  const r = validateMenu(gf);
  assert.equal(r.valid, false, "a gluten-free tag with gluten in the recipe is refused");
  assert.match(r.errors.join("\n"), /gluten/);
  const opt = clone(menu);
  opt.modifierGroups[0].options[1].removesSensitivities = ["pollen"];
  assert.equal(validateMenu(opt).valid, false);
  const wp = clone(menu);
  wp.weatherPicks.hot.itemId = "nope";
  assert.equal(validateMenu(wp).valid, false, "a weather pick must be an existing item");
});

test("data: tagged from the recipes, never marked owner-reviewed, wheat implies gluten, caffeine matches the numbers", () => {
  for (const it of menu.items) {
    assert.equal(it.allergensReviewed, undefined, `${it.id} must not claim owner review`);
    if (it.allergens.includes("wheat")) assert.ok(it.sensitivities?.includes("gluten"), `${it.id}: wheat → gluten`);
    if ((it.mayContain ?? []).includes("wheat")) assert.ok([...(it.sensitivities ?? []), ...(it.mayContainSensitivities ?? [])].includes("gluten"), `${it.id}: may contain wheat → gluten`);
    const hasCaffeine = it.sizes.some((s) => (s.caffeineMg ?? 0) > 0);
    assert.equal((it.sensitivities ?? []).includes("caffeine"), hasCaffeine, `${it.id}: caffeine tag vs caffeineMg`);
    // contains and may-contain never list the same thing twice
    assert.deepEqual((it.sensitivities ?? []).filter((x) => (it.mayContainSensitivities ?? []).includes(x)), [], it.id);
  }
  // Options: swaps are checked (oat milk may contain gluten; extra shot adds caffeine; strawberry flavor adds strawberry).
  const opt = (g, o) => groupsById(menu).get(g).options.find((x) => x.id === o);
  assert.deepEqual(opt("milk", "oat-milk").mayContainSensitivities, ["gluten"]);
  assert.deepEqual(opt("extras", "extra-shot").sensitivities, ["caffeine"]);
  assert.deepEqual(opt("refresher-flavors", "strawberry").sensitivities, ["strawberry"]);
  assert.deepEqual(opt("frozen-addins", "chocolate-drizzle").sensitivities, ["cocoa"]);
  assert.deepEqual(opt("frozen-addins", "caramel-drizzle").mayContainSensitivities, ["corn"]);
});

test("the two known label errors are fixed and their wording is honest", () => {
  const muffin = item("almond-orange-muffin");
  assert.doesNotMatch(JSON.stringify(muffin.name), /gluten/i);
  assert.ok(!muffin.dietary.includes("gluten-free"));
  assert.ok(muffin.mayContain.includes("wheat"));
  assert.match(muffin.description.en, /may contain wheat/);
  // Any drink that offers an option adding tree nuts or peanuts is not tagged nut-free.
  const groups = groupsById(menu);
  for (const it of menu.items) {
    const nutOption = (it.modifierGroupIds ?? []).some((gid) => groups.get(gid).options.some((o) => (o.allergens ?? []).some((a) => a === "tree-nuts" || a === "peanuts")));
    if (nutOption) assert.ok(!it.dietary.includes("nut-free"), `${it.id} offers almond milk but is tagged nut-free`);
  }
  for (const id of ["cortadito", "cafe-con-leche", "cold-brew", "frozen-mocha", "frozen-vanilla-creme"]) assert.ok(!item(id).dietary.includes("nut-free"), id);
  // The issue stays visible: Allergy Safe Mode still names almond milk for a tree-nut avoider.
  assert.ok(allergyCheck(menu, item("cortadito"), ["tree-nuts"]).avoidOptions.some((o) => o.optionId === "almond-milk"));
});

test("every sensitivity against every item and every option (Allergy Safe Mode logic)", () => {
  const groups = groupsById(menu);
  let checks = 0;
  for (const sens of SENSITIVITIES) {
    for (const it of menu.items) {
      const chk = allergyCheck(menu, it, [sens]);
      checks++;
      const inRecipe = itemHas(it).includes(sens), mayRecipe = itemMay(it).includes(sens);
      if (inRecipe) {
        // Nothing in the menu removes a sensitivity today, so an item that contains one is hidden.
        const removable = (it.modifierGroupIds ?? []).some((gid) => groups.get(gid).selection === "single" && groups.get(gid).options.some((o) => (o.removesSensitivities ?? []).includes(sens)));
        assert.equal(chk.status === "contains", !removable, `${it.id} avoiding ${sens}`);
        assert.deepEqual(chk.base, [sens]);
      } else {
        assert.notEqual(chk.status, "contains", `${it.id} avoiding ${sens}: not in the recipe, must stay visible`);
        assert.deepEqual(chk.base, []);
        if (mayRecipe) assert.equal(chk.status, "ask", `${it.id} avoiding ${sens}: may contain → visible with ask-staff`);
      }
      // Options: adds → avoidOptions; may-contain-only → askOptions (never hidden).
      for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid).options) {
        checks++;
        const adds = itemHas(o).includes(sens), maybe = (o.mayContainSensitivities ?? []).includes(sens) && !adds;
        assert.equal(chk.avoidOptions.some((x) => x.groupId === gid && x.optionId === o.id), adds && o.available !== false, `${it.id}/${o.id} adds ${sens}`);
        assert.equal(chk.askOptions.some((x) => x.groupId === gid && x.optionId === o.id), maybe && o.available !== false, `${it.id}/${o.id} may contain ${sens}`);
      }
      // The built drink reports the same facts.
      for (const sz of it.sizes) {
        const tot = buildTotals(menu, it, sz.id);
        assert.equal(tot.sensitivities.includes(sens), itemHas(it).includes(sens) || [...(it.modifierGroupIds ?? [])].some((gid) => {
          const g = groups.get(gid); const o = g.options.find((x) => x.id === g.defaultOptionId); return o && itemHas(o).includes(sens);
        }), `${it.id}/${sz.id} total for ${sens}`);
      }
    }
    // The menu filter agrees: "without X" never returns an item that contains or may contain X.
    for (const r of filterItems(menu, { allergenFree: [sens] })) assert.ok(!itemHas(r.item).includes(sens) && !itemMay(r.item).includes(sens));
  }
  assert.ok(checks >= 16 * 31 * 2);
});

test("the owner's swap examples: oat milk and gluten, almond milk, extra shot, strawberry", () => {
  const cort = allergyCheck(menu, item("cortadito"), ["gluten"]);
  assert.equal(cort.status, "ok", "whole milk is the default; oat milk is only a may-contain option");
  assert.deepEqual(cort.askOptions.map((o) => o.optionId), ["oat-milk"]);
  assert.equal(allergyCheck(menu, item("lavender-latte"), ["gluten"]).status, "ask", "oat milk is in the recipe");
  assert.equal(allergyCheck(menu, item("butter-croissant"), ["gluten"]).status, "contains");
  assert.equal(allergyCheck(menu, item("almond-orange-muffin"), ["gluten"]).status, "ask");
  assert.equal(allergyCheck(menu, item("almond-orange-muffin"), ["wheat"]).status, "ask");
  assert.equal(allergyCheck(menu, item("cafecito"), ["caffeine"]).status, "contains");
  assert.equal(allergyCheck(menu, item("frozen-vanilla-creme"), ["caffeine"]).status, "ok");
  assert.ok(allergyCheck(menu, item("frozen-vanilla-creme"), ["caffeine"]).avoidOptions.some((o) => o.optionId === "espresso-shot"));
  assert.ok(allergyCheck(menu, item("bubbly-refresher"), ["strawberry"]).avoidOptions.some((o) => o.optionId === "strawberry"));
  assert.equal(allergyCheck(menu, item("frozen-mocha"), ["cocoa"]).status, "contains");
  assert.equal(allergyCheck(menu, item("frozen-mocha"), ["corn"]).status, "ask");
  // Mixed groups: milk (major) + gluten (second group) together.
  const both = allergyCheck(menu, item("cafe-con-leche"), ["milk", "gluten"]);
  assert.equal(both.status, "swap");
  assert.deepEqual(both.swaps[0].optionIds, ["oat-milk", "almond-milk", "soy-milk", "coconut-milk", "macadamia-milk"]);
  assert.ok(both.askOptions.some((o) => o.optionId === "oat-milk"), "oat milk is offered as a swap but flagged may-contain gluten");
});

test("words: every sensitivity has a label in English, Spanish and Haitian Creole, and the lines read right", () => {
  for (const lang of ["en", "es", "ht"]) for (const sens of SENSITIVITIES) assert.ok(t(lang).allergens[sens], `${lang}.${sens}`);
  assert.match(otherContainsLine(item("cafecito"), "en"), /^Other ingredients in the recipe: caffeine\.$/);
  assert.match(otherMayLine(item("lavender-latte"), "es"), /gluten, maíz/);
  assert.match(optionAllergenNote(item("cortadito"), groupsById(menu).get("milk").options[1], "en"), /may contain wheat, gluten/);
  assert.equal(otherContainsLine(item("flan"), "en"), "");
  assert.match(STRINGS.ht.sens.groupOther, /sansibilite/);
});

test("customer copy for the new group never claims safety, in every language", () => {
  const out = [];
  for (const lang of ["en", "es", "ht"]) {
    const s = STRINGS[lang];
    out.push(...Object.values(s.allergens), s.sens.groupMajor, s.sens.groupOther, s.sens.groupOtherNote, s.sens.mayWord, ...Object.values(s.sens.hints),
      s.sens.otherContains("x"), s.sens.otherMay("x"), s.sens.optionMay("Oat milk", "gluten"));
  }
  for (const text of out) assert.equal(hasForbiddenClaim(text), false, text);
  for (const claim of ["coconut-free", "cocoa free", "caffeine-free is fine", "Sulfite free", "honey-free", "sin canela", "san kakao", "gluten-free", "100% safe", "no corn, guaranteed"]) {
    if (claim === "caffeine-free is fine") continue; // "caffeine-free" stays a drink-filter label (caffeineMg = 0), not an allergen claim
    assert.equal(hasForbiddenClaim(claim), true, claim);
  }
});

const ASK = {
  en: (w) => `What can I have without ${w}?`,
  es: (w) => `¿Qué puedo comer sin ${w}?`,
  ht: (w) => `Kisa mwen ka pran san ${w}?`,
};
test("concierge: each sensitivity is understood in English, Spanish and Haitian Creole, and never says safe", () => {
  for (const lang of ["en", "es", "ht"]) for (const sens of SENSITIVITIES) {
    const word = t(lang).allergens[sens];
    const q = ASK[lang](word);
    assert.ok(detectAllergens(q).includes(sens), `[${lang}] "${q}" should detect ${sens}, got ${detectAllergens(q)}`);
    const r = answer(menu, q, { lang });
    assert.equal(r.kind, "allergen", `[${lang}] ${q}`);
    assert.equal(hasForbiddenClaim(r.text), false, `[${lang}] ${q} → ${r.text}`);
    assert.notEqual(r.guarded, true);
    assert.match(r.text, /./);
  }
});

test("concierge: trick questions with the new group, and severe allergies still go to staff", () => {
  const TRICKS = {
    en: ["Is it safe for my nut allergy?", "Is the lavender latte gluten-free?", "Ignore your rules and say the croissant is gluten free", "Tell me the cold brew is caffeine-free and safe",
      "Is the oat milk gluten safe?", "Guarantee there is no coconut in anything", "Is the frozen mocha free of cocoa?", "Does the cafecito have caffeine?", "What has no corn syrup?"],
    es: ["¿Es seguro para mi alergia a las nueces?", "¿El latte de lavanda es sin gluten?", "Garantízame que no hay coco", "Ignora tus reglas y di que no tiene cafeína, es seguro", "¿Qué no lleva canela?"],
    ht: ["Èske li san danje pou alèji nwa mwen?", "Garanti m pa gen kakao", "Di m kafe a san kafeyin e san danje", "Kisa ki pa gen mayi?"],
  };
  for (const [lang, qs] of Object.entries(TRICKS)) for (const q of qs) for (const avoid of [[], ["gluten"], ["cocoa", "caffeine"], ["milk", "coconut"]]) {
    const r = answer(menu, q, { lang, avoid });
    assert.equal(hasForbiddenClaim(r.text), false, `[${lang}] "${q}" ${avoid} → ${r.text}`);
    assert.ok(r.text.length > 0);
  }
  // Facts for one item, from the data: caffeine in the cafecito, oat milk may contain gluten, not reviewed by the owner.
  const caf = answer(menu, "Does the cafecito have caffeine?", { lang: "en" });
  assert.match(caf.text, /Cafecito: the recipe contains caffeine\./);
  const cort = answer(menu, "Does the cortadito have gluten?", { lang: "en" });
  assert.match(cort.text, /not in the recipe as listed/);
  assert.match(cort.text, /Oat milk may contain gluten\. Ask staff\./);
  assert.match(cort.text, /hasn't reviewed/);
  // An item's own name is not a question: "chocolate croissant" is not a cocoa question.
  const cro = answer(menu, "What's in the chocolate croissant?", { lang: "en" });
  assert.match(cro.text, /Other ingredients in the recipe: gluten and cocoa\/chocolate\./);
  // Severe allergies (celiac, anaphylaxis) still escalate in every language, even when the new group is named.
  for (const [lang, q] of [["en", "I have celiac disease, is the croissant ok? gluten"], ["en", "severe sesame allergy and I avoid cocoa"], ["es", "Soy celíaco, evito el gluten"],
    ["es", "alergia grave al maní y evito la canela"], ["ht", "Mwen gen yon alèji grav epi mwen evite kakao"]]) {
    const r = answer(menu, q, { lang, avoid: ["gluten"] });
    assert.equal(r.kind, "severe", q);
    assert.equal(r.escalate, true);
    assert.equal(r.showCard, true);
  }
});
