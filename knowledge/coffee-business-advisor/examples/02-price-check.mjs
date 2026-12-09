// Example 2: sense-check a draft menu against the Experts21 price ranges and the $8.50 ticket goal.
// Run: node knowledge/coffee-business-advisor/examples/02-price-check.mjs [path/to/menu.json]
// Facts: docs/menu-and-pricing-direction.md
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const RANGES = { // Experts21 docs/07-marketing.md "Pricing (draft)"
  cafecito: [3.0, 4.0], espresso: [3.75, 4.5], cortado: [4.75, 5.5], latte: [5.75, 7.0],
  "cold-brew": [5.5, 6.5], "signature-cold": [6.75, 8.0], "pour-over": [6, 9], pastry: [2.5, 4.5], beans: [18, 26],
};
const VENTANITA_MAX = 4.0, TARGET_TICKET = 8.5;

export function priceReport(menu) {
  const items = menu.sections.flatMap((s) => s.items);
  const out = [];
  for (const it of items) {
    const r = RANGES[it.range];
    if (!r) out.push(`? ${it.id}: no range "${it.range}"`);
    else if (it.price < r[0] || it.price > r[1]) out.push(`! ${it.id}: $${it.price.toFixed(2)} outside $${r[0]}–$${r[1]}`);
  }
  const cortadito = items.find((i) => i.id === "cortadito");
  if (cortadito && cortadito.price >= VENTANITA_MAX) out.push(`! cortadito $${cortadito.price} — Experts21 aims under $4 to win traditionalists`);
  const drinks = items.filter((i) => i.tags.includes("hot") || i.tags.includes("iced"));
  const food = items.filter((i) => i.range === "pastry");
  const avgDrink = drinks.reduce((a, i) => a + i.price, 0) / drinks.length;
  const avgFood = food.reduce((a, i) => a + i.price, 0) / food.length;
  const ticket = avgDrink + avgFood;
  out.push(`  drink + food average ticket ≈ $${ticket.toFixed(2)} (goal $${TARGET_TICKET.toFixed(2)}+)`);
  for (const s of ["iced", "hot"]) {
    const n = items.filter((i) => i.tags.includes(s) && i.tags.includes("featured")).length;
    if (n < 2) out.push(`! only ${n} featured ${s} item(s); the drink pick needs 2+`);
  }
  return { lines: out, ticket };
}

const path = process.argv[2] ?? new URL("./01-draft-menu.json", import.meta.url);
const menu = JSON.parse(readFileSync(path, "utf8"));
const { lines, ticket } = priceReport(menu);
console.log(lines.join("\n"));
if (!process.argv[2]) {
  assert.equal(lines.filter((l) => l.startsWith("!") || l.startsWith("?")).length, 0);
  // Finding: a simple average of one drink + one pastry is ~$8.07, BELOW the $8.50 goal, because the
  // cheap Cuban drinks (the traditionalist hook) pull it down. The fix is not raising the cortadito:
  // it's upsells (a second pastry, beans, signature cold drinks) the app should feature.
  assert.ok(ticket < TARGET_TICKET && ticket > 7.5);
  const tooHigh = structuredClone(menu); tooHigh.sections[0].items[1].price = 4.25;
  assert.ok(priceReport(tooHigh).lines.some((l) => l.includes("cortadito")));
  console.log("OK: prices sit inside the Experts21 ranges; a $4+ cortadito is flagged; the average drink+pastry ticket (~$8.07) is short of $8.50, so the app should feature upsells");
}
