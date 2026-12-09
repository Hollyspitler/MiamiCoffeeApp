// Example 1: build the customer allergen text for an item in English and Spanish, in words (never
// icon- or colour-only): "Contains" from the item, "May contain" only where cross-contact is real,
// and what each option adds or removes (almond milk adds tree nuts; oat milk removes milk).
// Uses docs/samples/menu.sample.json.
// Run from the repo root: node knowledge/food-labeling-compliance/examples/01-allergen-statement.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const menu = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
// The nine major allergens (sesame since 2023-01-01, FASTER Act).
const WORDS = {
  en: { milk: "milk", eggs: "eggs", fish: "fish", "crustacean-shellfish": "shellfish", "tree-nuts": "tree nuts",
        peanuts: "peanuts", wheat: "wheat", soybeans: "soy", sesame: "sesame",
        contains: "Contains", may: "May contain", none: "No major allergens in the recipe", adds: "adds", removes: "removes" },
  es: { milk: "leche", eggs: "huevo", fish: "pescado", "crustacean-shellfish": "mariscos", "tree-nuts": "frutos secos",
        peanuts: "maní", wheat: "trigo", soybeans: "soya", sesame: "ajonjolí",
        contains: "Contiene", may: "Puede contener", none: "Sin alérgenos principales en la receta", adds: "agrega", removes: "quita" },
};
assert.equal(Object.keys(WORDS.en).length - 5, 9, "exactly nine allergens");

const list = (ids, w) => ids.map((a) => w[a]).join(", ");
export function allergenText(item, lang) {
  const w = WORDS[lang], lines = [];
  lines.push(item.allergens.length ? `${w.contains}: ${list(item.allergens, w)}.` : `${w.none}.`);
  if (item.mayContain?.length) lines.push(`${w.may}: ${list(item.mayContain, w)}.`);
  for (const gid of item.modifierGroupIds ?? []) {
    for (const o of menu.modifierGroups.find((g) => g.id === gid).options) {
      const parts = [];
      const adds = (o.allergens ?? []).filter((a) => !item.allergens.includes(a));
      if (adds.length) parts.push(`${w.adds} ${list(adds, w)}`);
      const removes = (o.removesAllergens ?? []).filter((a) => item.allergens.includes(a));
      if (removes.length) parts.push(`${w.removes} ${list(removes, w)}`);
      if (parts.length) lines.push(`${o.name[lang]}: ${parts.join("; ")}.`);
    }
  }
  return lines;
}

const byId = Object.fromEntries(menu.items.map((i) => [i.id, i]));
const cortaditoEn = allergenText(byId.cortadito, "en");
const pastelitoEs = allergenText(byId["guava-pastelito"], "es");
const coldBrewEn = allergenText(byId["cold-brew"], "en");
console.log("Cortadito (EN):", cortaditoEn);
console.log("Pastelito (ES):", pastelitoEs);
console.log("Cold brew (EN):", coldBrewEn);

assert.deepEqual(cortaditoEn.slice(0, 1), ["Contains: milk."]);
assert.ok(cortaditoEn.includes("Almond milk: adds tree nuts; removes milk."));
assert.ok(!cortaditoEn.some((l) => l.startsWith("Guava")), "foam adds milk, but the cortadito already contains milk");
assert.deepEqual(pastelitoEs.slice(0, 2), ["Contiene: trigo, leche, huevo.", "Puede contener: frutos secos, ajonjolí."]);
assert.equal(coldBrewEn[0], "No major allergens in the recipe.");
assert.ok(coldBrewEn.includes("Whole milk: adds milk."), "add-ons that add an allergen are shown on the option");
// Never "allergen-free": the wording says the recipe, and the shop notice covers cross-contact.
assert.ok(![...cortaditoEn, ...coldBrewEn].some((l) => /allergen-free|safe for/i.test(l)));
console.log("OK: allergens in words in EN and ES, may-contain only where set, option changes shown.");
