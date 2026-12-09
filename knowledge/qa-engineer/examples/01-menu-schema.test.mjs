// Example 1: schema tests for data/menu.json with Node's built-in test runner. The sample menu must
// be valid, and every negative case must fail with the right error, so a schema change that loosens a
// rule is caught. Uses docs/samples/menu.schema.json and menu.sample.json.
// Run from the repo root: node --test knowledge/qa-engineer/examples/01-menu-schema.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const schema = JSON.parse(readFileSync("docs/samples/menu.schema.json", "utf8"));
const menu = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const validate = ajv.compile(schema);
const errorsFor = (m) => (validate(m) ? [] : validate.errors.map((e) => `${e.instancePath} ${e.keyword}`));
const mutate = (fn) => { const m = structuredClone(menu); fn(m); return m; };

test("the sample menu is valid", () => assert.deepEqual(errorsFor(menu), []));

const cases = [
  ["price with 3 decimals", (m) => { m.items[0].sizes[0].price = 3.755; }, "/items/0/sizes/0/price multipleOf"],
  ["price as a string", (m) => { m.items[0].sizes[0].price = "3.75"; }, "/items/0/sizes/0/price type"],
  ["unknown allergen", (m) => { m.items[0].allergens.push("coconut"); }, "/items/0/allergens/1 enum"],
  ["missing Spanish name", (m) => { delete m.items[0].name.es; }, "/items/0/name required"],
  ["typo'd field", (m) => { m.items[0].calory = 70; }, "/items/0 additionalProperties"],
  ["prices shown with tax", (m) => { m.pricesIncludeTax = true; }, "/pricesIncludeTax const"],
  ["fractional calories", (m) => { m.items[0].sizes[0].calories = 70.5; }, "/items/0/sizes/0/calories type"],
];
for (const [name, fn, want] of cases) {
  test(`rejects: ${name}`, () => assert.ok(errorsFor(mutate(fn)).includes(want), `${want} not in ${errorsFor(mutate(fn))}`));
}

test("rejects a diet tag that contradicts an allergen (vegan + milk)", () => {
  const errs = errorsFor(mutate((m) => { m.items[0].dietary.push("vegan"); }));
  assert.ok(errs.length > 0);
});

test("prices format the way customers see them in both languages", () => {
  const fmt = (l, n) => new Intl.NumberFormat(l, { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" }).format(n);
  assert.equal(fmt("en-US", 2.75), "$2.75");
  assert.equal(fmt("es-US", 5.75), "$5.75");
});
