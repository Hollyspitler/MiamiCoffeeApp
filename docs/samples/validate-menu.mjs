// Validate a menu file against menu.schema.json (JSON Schema 2020-12, Ajv) plus the rules JSON Schema
// can't express: unique ids, references, FDA calorie rounding, estimated-nutrition labelling.
// Run: cd docs/samples && npm install && node validate-menu.mjs [path/to/menu.json]
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const here = new URL(".", import.meta.url);
const schema = JSON.parse(readFileSync(new URL("menu.schema.json", here), "utf8"));
const file = process.argv[2] ?? new URL("menu.sample.json", here);
const menu = JSON.parse(readFileSync(file, "utf8"));

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false }); // required inside if/then is valid 2020-12
addFormats(ajv);
const validate = ajv.compile(schema);

export function semanticErrors(m) {
  const errs = [], warn = [];
  const dup = (arr, what) => { const s = new Set(); for (const x of arr) { if (s.has(x.id)) errs.push(`duplicate ${what} id "${x.id}"`); s.add(x.id); } };
  dup(m.categories, "category"); dup(m.items, "item"); dup(m.modifierGroups, "modifier group");
  const cats = new Set(m.categories.map((c) => c.id)), groups = new Map(m.modifierGroups.map((g) => [g.id, g]));
  for (const g of m.modifierGroups) {
    dup(g.options, `option in ${g.id}`);
    if (g.min > g.max) errs.push(`${g.id}: min > max`);
    if (g.defaultOptionId && !g.options.some((o) => o.id === g.defaultOptionId)) errs.push(`${g.id}: defaultOptionId not an option`);
  }
  // FDA 21 CFR 101.11: calories to nearest 5 up to 50, nearest 10 above 50.
  const fdaRounded = (c) => (c <= 50 ? c % 5 === 0 : c % 10 === 0);
  for (const it of m.items) {
    if (!cats.has(it.categoryId)) errs.push(`${it.id}: unknown category "${it.categoryId}"`);
    for (const gid of it.modifierGroupIds ?? []) if (!groups.has(gid)) errs.push(`${it.id}: unknown modifier group "${gid}"`);
    dup(it.sizes, `size in ${it.id}`);
    for (const s of it.sizes) if (!fdaRounded(s.calories)) warn.push(`${it.id}/${s.id}: ${s.calories} cal isn't FDA-rounded (nearest 5 ≤ 50, nearest 10 above)`);
    if (it.availability.seasonal && it.availability.seasonal.start > it.availability.seasonal.end) errs.push(`${it.id}: seasonal start after end`);
    // An option that adds an allergen the item claims to be free of must be visible to customers.
    for (const gid of it.modifierGroupIds ?? []) for (const o of groups.get(gid)?.options ?? []) {
      if ((o.allergens ?? []).includes("tree-nuts") && it.dietary.includes("nut-free")) warn.push(`${it.id}: "nut-free" but option ${o.id} adds tree nuts; show this on the option`);
      if ((o.allergens ?? []).includes("milk") && it.dietary.includes("vegan")) warn.push(`${it.id}: vegan item offers ${o.id} (milk); label the option`);
    }
    if (it.nutritionSource.status === "estimated") warn.push(`${it.id}: nutrition is ESTIMATED; the app must label it until staff confirm`);
  }
  return { errs, warn };
}

const ok = validate(menu);
const { errs, warn } = semanticErrors(menu);
if (!ok) for (const e of validate.errors) console.log(`SCHEMA ${e.instancePath || "/"} ${e.message}`);
for (const e of errs) console.log(`ERROR  ${e}`);
for (const w of warn) console.log(`WARN   ${w}`);
console.log(ok && !errs.length ? `VALID: ${menu.items.length} items, ${menu.modifierGroups.length} modifier groups` : "INVALID");
process.exitCode = ok && !errs.length ? 0 : 1;
