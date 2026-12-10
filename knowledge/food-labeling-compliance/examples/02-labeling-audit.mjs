// Example 2: Hollyspitler's pre-approval audit of a menu. Flags, by severity:
//  High   – a diet tag that a DEFAULT option breaks, or an allergen id outside the nine
//  Medium – a diet tag that an optional add-on breaks (must be labelled on the option)
//  Medium – prices shown as tax-included, or missing tax line inputs
//  Low    – estimated nutrition (UI must show "est."), calories not FDA-rounded
// Runs on docs/samples/menu.sample.json and on a deliberately broken copy.
// Run from the repo root: node knowledge/food-labeling-compliance/examples/02-labeling-audit.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const NINE = ["milk", "eggs", "fish", "crustacean-shellfish", "tree-nuts", "peanuts", "wheat", "soybeans", "sesame"];
const BREAKS = { vegan: ["milk", "eggs", "fish", "crustacean-shellfish"], "dairy-free": ["milk"], "gluten-free": ["wheat"], "nut-free": ["tree-nuts", "peanuts"] };

export function audit(menu) {
  const f = [];
  if (menu.pricesIncludeTax !== false) f.push(["Medium", "menu", "prices must be shown before tax with the 7% Miami-Dade line"]);
  const groups = new Map(menu.modifierGroups.map((g) => [g.id, g]));
  for (const it of menu.items) {
    for (const a of [...it.allergens, ...(it.mayContain ?? [])]) if (!NINE.includes(a)) f.push(["High", it.id, `unknown allergen "${a}"`]);
    for (const gid of it.modifierGroupIds ?? []) {
      const g = groups.get(gid);
      for (const o of g.options) for (const [tag, bad] of Object.entries(BREAKS)) {
        if (!it.dietary.includes(tag)) continue;
        const hit = (o.allergens ?? []).filter((a) => bad.includes(a));
        if (!hit.length) continue;
        const isDefault = g.defaultOptionId === o.id && g.min >= 1;
        f.push([isDefault ? "High" : "Medium", it.id, `"${tag}" but ${isDefault ? "default" : "optional"} ${o.id} adds ${hit.join(", ")}${isDefault ? ": remove the tag or change the default" : ": show it on the option"}`]);
      }
    }
    if (it.nutritionSource.status === "estimated") f.push(["Low", it.id, 'nutrition estimated: show "est." until staff confirm']);
    for (const s of it.sizes) if (s.calories > 50 ? s.calories % 10 : s.calories % 5) f.push(["Low", it.id, `${s.id}: ${s.calories} cal not FDA-rounded`]);
  }
  const order = { High: 0, Medium: 1, Low: 2 };
  return f.sort((a, b) => order[a[0]] - order[b[0]]);
}
const verdict = (f) => (f.some((x) => x[0] === "High") ? "BLOCK" : f.some((x) => x[0] === "Medium") ? "PASS WITH FIXES" : "PASS");

const sample = JSON.parse(readFileSync("docs/samples/menu.sample.json", "utf8"));
const s = audit(sample);
console.log("Sample:", verdict(s)); for (const x of s) console.log("  ", x.join(" | "));
assert.equal(verdict(s), "PASS WITH FIXES");
assert.ok(s.some(([sev, id, m]) => sev === "Medium" && id === "cold-brew" && m.includes("almond-milk")));

// Broken copy: tag the cortadito (default whole milk) dairy-free and use a made-up allergen.
const broken = structuredClone(sample);
broken.items[0].dietary.push("dairy-free");
broken.items[3].mayContain.push("coconut");
broken.pricesIncludeTax = true;
const b = audit(broken);
console.log("Broken:", verdict(b)); for (const x of b.filter((x) => x[0] !== "Low")) console.log("  ", x.join(" | "));
assert.equal(verdict(b), "BLOCK");
assert.ok(b.some(([sev, id, m]) => sev === "High" && id === "cortadito" && m.includes("default whole-milk")));
assert.ok(b.some(([sev, , m]) => sev === "High" && m.includes('"coconut"')), "coconut isn't one of the nine; label it in words but not as a major allergen");
console.log("OK: sample needs option labels (PASS WITH FIXES); broken copy is BLOCKED.");
