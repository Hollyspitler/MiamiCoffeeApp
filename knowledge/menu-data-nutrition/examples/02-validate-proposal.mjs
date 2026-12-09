// Example 2: apply propose_menu_change operations to a copy of the menu and validate the result
// with Ajv (JSON Schema 2020-12) plus two semantic checks, as the chat Function does at proposal
// time. A good proposal passes; a bad one (typo'd field, unrounded calories, vegan + milk) fails
// with errors the agent can fix. Uses docs/samples/menu.schema.json and menu.sample.json.
// Run from the repo root: node knowledge/menu-data-nutrition/examples/02-validate-proposal.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const schema = JSON.parse(readFileSync("docs/samples/menu.schema.json", "utf8"));
const menu = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const validateSchema = ajv.compile(schema);

function applyOperations(base, operations) {
  const m = structuredClone(base);
  const item = (id) => m.items.find((i) => i.id === id) ?? (() => { throw new Error(`unknown item "${id}"`); })();
  for (const op of operations) {
    switch (op.op) {
      case "add_item": if (m.items.some((i) => i.id === op.item.id)) throw new Error(`item "${op.item.id}" exists`); m.items.push(op.item); break;
      case "update_item": Object.assign(item(op.itemId), op.changes); break;
      case "remove_item": m.items = m.items.filter((i) => i.id !== op.itemId); break;
      case "set_price": item(op.itemId).sizes.find((s) => s.id === op.sizeId).price = op.price; break;
      default: throw new Error(`operation "${op.op}" not handled in this example`);
    }
  }
  const [d, n] = m.menuVersion.split("."); // bump menuVersion on every change
  m.menuVersion = `${d}.${Number(n) + 1}`;
  return m;
}

function semantic(m) {
  const errs = [];
  const fda = (c) => (c <= 50 ? c % 5 === 0 : c % 10 === 0);
  for (const it of m.items) {
    if (!m.categories.some((c) => c.id === it.categoryId)) errs.push(`${it.id}: unknown category`);
    for (const s of it.sizes) if (!fda(s.calories)) errs.push(`${it.id}/${s.id}: ${s.calories} cal not FDA-rounded`);
  }
  return errs;
}

function check(operations) {
  const next = applyOperations(menu, operations);
  const ok = validateSchema(next);
  const errors = [...(ok ? [] : validateSchema.errors.map((e) => `${e.instancePath || "/"} ${e.message}`)), ...semantic(next)];
  return { valid: errors.length === 0, errors, menuVersion: next.menuVersion };
}

// Good: raise the cortadito to $4.00 and add a café con leche.
const good = check([
  { op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4.0 },
  { op: "add_item", item: {
    id: "cafe-con-leche", categoryId: "espresso",
    name: { en: "Café con leche", es: "Café con leche" },
    description: { en: "Cuban espresso with plenty of steamed whole milk", es: "Espresso cubano con abundante leche entera vaporizada" },
    temperature: ["hot"],
    sizes: [{ id: "12oz", label: { en: "12 oz", es: "12 oz" }, volumeFlOz: 12, price: 4.5, calories: 190, caffeineMg: 128, sugarG: 24 }],
    allergens: ["milk"], dietary: ["vegetarian", "gluten-free", "nut-free"], modifierGroupIds: ["milk", "extras"], tags: [],
    availability: { status: "available" },
    nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: [171890, 171265, 169655], estimatedAt: "2026-12-09" } } },
]);
console.log("Good proposal:", good);
assert.equal(good.valid, true);
assert.equal(good.menuVersion, "2026-12-09.2");

// Bad: typo'd field, unrounded calories, and "vegan" on an item that contains milk.
const bad = check([
  { op: "update_item", itemId: "cortadito", changes: { dietary: ["vegan"], calory: 70 } },
  { op: "set_price", itemId: "cold-brew", sizeId: "12oz", price: 5.555 },
  { op: "update_item", itemId: "lavender-latte", changes: { sizes: [{ id: "12oz", label: { en: "12 oz", es: "12 oz" }, volumeFlOz: 12, price: 5.75, calories: 213, caffeineMg: 128, sugarG: 22 }] } },
]);
console.log("Bad proposal:", bad);
assert.equal(bad.valid, false);
assert.ok(bad.errors.some((e) => e.includes("additional properties")), "typo'd field rejected");
assert.ok(bad.errors.some((e) => e.includes("multiple of 0.01")), "price must be whole cents");
assert.ok(bad.errors.some((e) => e.includes("213 cal not FDA-rounded")));
assert.ok(bad.errors.length >= 4, "vegan + milk is rejected by the schema too");
console.log("OK: good proposal VALID, bad proposal returns", bad.errors.length, "errors for the agent to fix.");
