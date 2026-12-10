// Run from the repo root: node knowledge/local-seo/examples/01-jsonld-check.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildJsonLd } from "../../../scripts/build.mjs";

const read = (p) => JSON.parse(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));
const ld = JSON.parse(buildJsonLd(read("data/site.json"), read("data/menu.json")));
assert.equal(ld["@type"], "CafeOrCoffeeShop");
const items = ld.hasMenu.hasMenuSection.flatMap((s) => s.hasMenuItem);
assert.ok(items.every((i) => i.offers.price && i.offers.priceCurrency === "USD"));
console.log(`OK: ${ld.hasMenu.hasMenuSection.length} sections, ${items.length} items; address ${ld.address ? "set" : "left out (placeholder)"}`);
