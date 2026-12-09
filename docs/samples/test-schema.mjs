// Negative tests: prove the schema and semantic checks reject the mistakes that matter.
// Run: cd docs/samples && npm install && npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const here = new URL(".", import.meta.url);
const schema = JSON.parse(readFileSync(new URL("menu.schema.json", here), "utf8"));
const sample = JSON.parse(readFileSync(new URL("menu.sample.json", here), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const validate = ajv.compile(schema);
const mutate = (fn) => { const m = structuredClone(sample); fn(m); return m; };
const rejects = (m) => assert.equal(validate(m), false, "expected schema to reject");

test("sample menu is valid", () => assert.equal(validate(sample), true, JSON.stringify(validate.errors)));
test("vegan item can't list milk", () => rejects(mutate((m) => m.items[2].allergens.push("milk"))));
test("dairy-free item can't list milk", () => rejects(mutate((m) => { m.items[1].dietary = ["dairy-free"]; m.items[1].allergens = ["milk"]; })));
test("gluten-free item can't list wheat", () => rejects(mutate((m) => { m.items[3].dietary = ["gluten-free"]; })));
test("nut-free item can't carry a tree-nut may-contain", () => rejects(mutate((m) => { m.items[2].mayContain = ["tree-nuts"]; })));
test("sesame is a known allergen; 'nuts' is not", () => {
  assert.equal(validate(mutate((m) => m.items[0].allergens.push("sesame"))), true);
  rejects(mutate((m) => m.items[0].allergens.push("nuts")));
});
test("every text needs Spanish", () => rejects(mutate((m) => delete m.items[0].name.es)));
test("price must be whole cents", () => rejects(mutate((m) => (m.items[0].sizes[0].price = 3.755))));
test("calories must be an integer", () => rejects(mutate((m) => (m.items[0].sizes[0].calories = 92.5))));
test("confirmed nutrition needs who and when", () => rejects(mutate((m) => (m.items[0].nutritionSource = { status: "confirmed", method: "lab-analysis" }))));
test("USDA estimates must cite FDC ids", () => rejects(mutate((m) => (m.items[0].nutritionSource = { status: "estimated", method: "usda-fdc" }))));
test("photos must live in /images/menu/ and have alt in both languages", () => {
  rejects(mutate((m) => (m.items[0].photo.src = "https://evil.example/x.jpg")));
  rejects(mutate((m) => delete m.items[0].photo.alt.es));
});
test("prices can't be marked tax-included", () => rejects(mutate((m) => (m.pricesIncludeTax = true))));
test("unknown fields are rejected (typo protection)", () => rejects(mutate((m) => (m.items[0].calorie = 90))));
