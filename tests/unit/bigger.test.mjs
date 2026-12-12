// The bigger menu (113 items, 18 option groups), the 15 new avoidable tags and the strings for the lab features.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { AVOID_GROUPS, AVOIDABLE, SENSITIVITIES, STRINGS, allergyCheck, buildTotals, groupsById, hasForbiddenClaim, itemHas, itemMay, t } from "../../public/js/menu-core.js";
import { LAB } from "../../public/js/lab-strings.js";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";

const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const NEW = ["oats", "pea-protein", "legumes", "molluscs", "mango", "pineapple", "citrus", "kiwi", "stone-fruits", "apple", "garlic", "onion", "food-dyes", "aspartame", "sugar-alcohols"];

test("bigger menu: validates, 100+ items, every item has three languages and a drawing, none is marked owner-reviewed", () => {
  assert.ok(menu.items.length >= 100);
  assert.deepEqual(validateMenu(menu).errors, []);
  for (const it of menu.items) {
    for (const l of ["en", "es", "ht"]) assert.ok(it.name[l] && it.description[l], `${it.id} ${l}`);
    assert.ok(existsSync(new URL(`../../public/images/menu/${it.id}.svg`, import.meta.url)), `${it.id} drawing`);
    assert.equal(it.allergensReviewed, undefined, it.id);
  }
  assert.ok(menu.categories.some((c) => c.id === "wraps-salads"));
});

test("picker groups: every avoidable id is in exactly one group, the 15 new ids are reachable, titles exist in three languages", () => {
  const all = AVOID_GROUPS.flatMap((g) => g.ids);
  assert.equal(new Set(all).size, all.length, "no id twice");
  assert.deepEqual([...all].sort(), [...AVOIDABLE].sort());
  for (const id of NEW) assert.ok(all.includes(id), id);
  for (const lang of ["en", "es", "ht"]) {
    const s = STRINGS[lang].sens;
    for (const k of ["groupMajor", "groupOther", "groupFruits", "groupAdditives", "search"]) assert.ok(s[k], `${lang}.${k}`);
    for (const id of NEW) assert.ok(t(lang).allergens[id], `${lang}.${id}`);
  }
});

test("every option's allergens and sensitivities reach the item totals when it is picked", () => {
  const groups = groupsById(menu);
  let checked = 0;
  for (const it of menu.items) for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid).options) {
    const sizeId = it.sizes[0].id;
    const tot = buildTotals(menu, it, sizeId, { [gid]: [o.id] });
    for (const a of o.allergens ?? []) assert.ok(tot.allergens.includes(a), `${it.id}+${o.id} contains ${a}`);
    for (const a of o.mayContain ?? []) assert.ok(tot.mayContain.includes(a) || tot.allergens.includes(a), `${it.id}+${o.id} may ${a}`);
    checked++;
  }
  assert.ok(checked > 300, `${checked} item/option pairs`);
});

test("each new avoidable tag filters every item and every option, never says ok when it is present", () => {
  const groups = groupsById(menu);
  for (const tag of NEW) {
    let seen = 0;
    for (const it of menu.items) {
      const r = allergyCheck(menu, it, [tag]);
      if (itemHas(it).includes(tag)) assert.equal(r.status, "contains", `${it.id} ${tag}`);
      else if (itemMay(it).includes(tag)) assert.notEqual(r.status, "ok", `${it.id} ${tag} may`);
      for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid).options) {
        const has = [...(o.allergens ?? []), ...(o.sensitivities ?? [])].includes(tag);
        const may = [...(o.mayContain ?? []), ...(o.mayContainSensitivities ?? [])].includes(tag);
        if ((has || may) && !itemHas(it).includes(tag)) {
          assert.ok([...r.avoidOptions, ...r.askOptions].some((x) => x.optionId === o.id), `${it.id} must flag option ${o.id} for ${tag}`);
          seen++;
        }
      }
    }
    void seen;
  }
  for (const tag of ["oats", "mango", "pineapple", "citrus", "food-dyes", "sugar-alcohols", "legumes", "onion", "garlic", "apple", "kiwi"]) {
    assert.ok(menu.items.some((i) => itemHas(i).includes(tag) || itemMay(i).includes(tag)) || menu.modifierGroups.some((g) => g.options.some((o) => [...(o.sensitivities ?? []), ...(o.mayContainSensitivities ?? [])].includes(tag))), `${tag} is used by the menu`);
  }
});

test("oat milk lists oats and may contain wheat and gluten; the no-wheat bread says it may contain wheat", () => {
  const g = groupsById(menu);
  const oat = g.get("milk").options.find((o) => o.id === "oat-milk");
  assert.ok(oat.sensitivities.includes("oats") && oat.mayContain.includes("wheat") && oat.mayContainSensitivities.includes("gluten"));
  const bread = g.get("bread").options.find((o) => o.id === "no-wheat-bread");
  assert.ok(bread.mayContain.includes("wheat"));
  assert.match(bread.name.en, /may contain wheat/i);
});

test("lab strings: the same keys in English, Spanish and Haitian Creole, and no forbidden claim anywhere", () => {
  const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort();
  assert.deepEqual(keys(LAB.es), keys(LAB.en));
  assert.deepEqual(keys(LAB.ht), keys(LAB.en));
  const texts = [];
  const walk = (o) => { for (const v of Object.values(o)) { if (typeof v === "string") texts.push(v); else if (typeof v === "function") { try { texts.push(String(v("Sample", 3, 2, "milk"))); } catch { /* needs other args */ } } else if (v && typeof v === "object") walk(v); } };
  for (const l of ["en", "es", "ht"]) walk(LAB[l]);
  assert.ok(texts.length > 50);
  for (const x of texts) assert.equal(hasForbiddenClaim(x.replaceAll("Allergy Safe Mode", "Allergy Mode")), false, x);
  assert.ok(SENSITIVITIES.length >= 31);
});
