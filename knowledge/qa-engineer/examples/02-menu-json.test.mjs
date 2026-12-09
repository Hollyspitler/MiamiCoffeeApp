// Example 2: unit tests for menu content with Node's built-in test runner (no dependencies).
// Run: node --test knowledge/qa-engineer/examples/02-menu-json.test.mjs
// Checks the rules in the menu-and-hours-content skill against the e2e fixture menu.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const menu = JSON.parse(readFileSync(new URL("./e2e/site/menu.json", import.meta.url), "utf8"));

export function menuProblems(m) {
  const p = [];
  const ids = new Set();
  for (const it of m.items ?? []) {
    if (ids.has(it.id)) p.push(`duplicate id ${it.id}`);
    ids.add(it.id);
    if (!it.name?.en || !it.name?.es) p.push(`${it.id}: needs en and es names`);
    if (typeof it.price !== "number" || !(it.price > 0)) p.push(`${it.id}: price must be a positive number`);
    else if (Math.round(it.price * 100) !== it.price * 100) p.push(`${it.id}: price has more than 2 decimals`);
  }
  for (const style of ["iced", "hot"]) {
    if (!(m.items ?? []).some((i) => i.tags?.includes(style) && i.tags.includes("featured")))
      p.push(`no featured ${style} item for the drink pick`);
  }
  return p;
}

test("fixture menu is valid", () => assert.deepEqual(menuProblems(menu), []));

test("catches string prices, missing Spanish and duplicate ids", () => {
  const bad = { items: [
    { id: "a", name: { en: "Latte" }, price: "4.50", tags: ["hot", "featured"] },
    { id: "a", name: { en: "Iced latte", es: "Latte helado" }, price: 4.999, tags: ["iced", "featured"] },
  ] };
  assert.deepEqual(menuProblems(bad), [
    "a: needs en and es names", "a: price must be a positive number",
    "duplicate id a", "a: price has more than 2 decimals",
  ]);
});

test("drink pick needs a featured item in each style", () => {
  assert.deepEqual(menuProblems({ items: [{ id: "x", name: { en: "X", es: "X" }, price: 3, tags: ["hot", "featured"] }] }),
    ["no featured iced item for the drink pick"]);
});

test("prices format the way customers see them", () => {
  const fmt = (n) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
  assert.equal(fmt(2.5), "$2.50");
  assert.equal(new Intl.NumberFormat("es-US", { style: "currency", currency: "USD" }).format(3.75), "$3.75");
});
