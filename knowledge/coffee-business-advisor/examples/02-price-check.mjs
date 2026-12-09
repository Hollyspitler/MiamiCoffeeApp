// Example 2: sense-check menu prices against the Experts21 price ranges and the $8.50 ticket goal.
// Applies the draft add_item operations (01-draft-additions.json) to the sample menu, checks the
// result is schema-valid, then reports every price outside its range and the drink + food ticket.
// Run from the repo root: node knowledge/coffee-business-advisor/examples/02-price-check.mjs
// Facts: docs/menu-and-pricing-direction.md
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const RANGES = { // Experts21 docs/07-marketing.md "Pricing (draft)"
  cafecito: [3.0, 4.0], espresso: [3.75, 4.5], cortado: [4.75, 5.5], latte: [5.75, 7.0],
  "cold-brew": [5.5, 6.5], "signature-cold": [6.75, 8.0], "pour-over": [6, 9], pastry: [2.5, 4.5], beans: [18, 26],
};
// Which range each item belongs to (the menu schema has no range field; this map is the advisor's).
const RANGE_OF = { cortadito: "cafecito", "cafe-con-leche": "cortado", "lavender-latte": "latte", "cold-brew": "cold-brew",
  "guava-foam-cold-brew": "signature-cold", "guava-pastelito": "pastry", "ham-croqueta": "pastry" };
const VENTANITA_MAX = 4.0, TARGET_TICKET = 8.5;

export function priceReport(menu) {
  const out = [];
  for (const it of menu.items) {
    const r = RANGES[RANGE_OF[it.id]];
    if (!r) { out.push(`? ${it.id}: no Experts21 range mapped`); continue; }
    for (const s of it.sizes) if (s.price < r[0] || s.price > r[1]) out.push(`! ${it.id}/${s.id}: $${s.price.toFixed(2)} outside $${r[0].toFixed(2)}–$${r[1].toFixed(2)}`);
  }
  const cortadito = menu.items.find((i) => i.id === "cortadito");
  if (cortadito && cortadito.sizes[0].price >= VENTANITA_MAX) out.push(`! cortadito $${cortadito.sizes[0].price} — Experts21 aims under $4 to win traditionalists`);
  const first = (i) => i.sizes[0].price;
  const drinks = menu.items.filter((i) => i.categoryId !== "food"), food = menu.items.filter((i) => i.categoryId === "food");
  const ticket = drinks.reduce((a, i) => a + first(i), 0) / drinks.length + food.reduce((a, i) => a + first(i), 0) / food.length;
  out.push(`  drink + food average ticket ≈ $${ticket.toFixed(2)} (goal $${TARGET_TICKET.toFixed(2)}+)`);
  return { lines: out, ticket };
}

const sample = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const draft = JSON.parse(readFileSync(new URL("./01-draft-additions.json", import.meta.url), "utf8"));
const menu = structuredClone(sample);
for (const op of draft.operations) { assert.equal(op.op, "add_item"); menu.items.push(op.item); }
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats(ajv);
const validate = ajv.compile(JSON.parse(readFileSync("docs/samples/menu.schema.json", "utf8")));
assert.ok(validate(menu), JSON.stringify(validate.errors));

const { lines, ticket } = priceReport(menu);
console.log(lines.join("\n"));
// The croqueta at $1.75 is below the Experts21 pastry range ($2.50–$4.50): flagged for the owner.
assert.deepEqual(lines.filter((l) => l.startsWith("!")), ["! ham-croqueta/each: $1.75 outside $2.50–$4.50"]);
// Finding: one drink + one food item averages below $8.50, because the Cuban drinks (the traditionalist
// hook) and cheap food pull it down. The fix is not a pricier cortadito: feature add-ons (a second
// pastry, signature cold drinks, extras) in the app.
assert.ok(ticket < TARGET_TICKET && ticket > 7);
const tooHigh = structuredClone(menu); tooHigh.items[0].sizes[0].price = 4.25;
assert.ok(priceReport(tooHigh).lines.some((l) => l.includes("Experts21 aims under $4")));
console.log("OK: draft additions are schema-valid; the $1.75 croqueta and a $4+ cortadito are flagged; the ticket is short of $8.50, so feature upsells");
