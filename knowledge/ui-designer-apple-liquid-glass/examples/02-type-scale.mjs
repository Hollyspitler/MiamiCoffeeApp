// Example 2: turn the HIG iOS text-style table into rem-based CSS tokens that scale with text zoom,
// and enforce the HIG minimum (11 pt) and our body size (17 pt).
// Run: node knowledge/ui-designer-apple-liquid-glass/examples/02-type-scale.mjs
import assert from "node:assert/strict";

const HIG_LARGE = [ // style, weight, size pt, leading pt (HIG Typography, iOS "Large (default)")
  ["large-title", 400, 34, 41], ["title-1", 400, 28, 34], ["title-2", 400, 22, 28], ["title-3", 400, 20, 25],
  ["headline", 600, 17, 22], ["body", 400, 17, 22], ["callout", 400, 16, 21], ["subhead", 400, 15, 20],
  ["footnote", 400, 13, 18], ["caption-1", 400, 12, 16], ["caption-2", 400, 11, 13],
];
const ROOT_PX = 16, MIN_PT = 11;

export function typeTokens(table = HIG_LARGE) {
  const lines = [":root {"];
  for (const [name, weight, size, leading] of table) {
    assert.ok(size >= MIN_PT, `${name} below HIG minimum`);
    const rem = +(size / ROOT_PX).toFixed(4);
    const lh = +(leading / size).toFixed(3);       // unitless line-height keeps scaling with zoom
    lines.push(`  --type-${name}: ${weight} ${rem}rem/${lh} var(--font-body);`);
  }
  lines.push("}");
  return lines.join("\n");
}

const css = typeTokens();
console.log(css);
assert.match(css, /--type-body: 400 1\.0625rem\/1\.294 var\(--font-body\);/);
assert.match(css, /--type-caption-2: 400 0\.6875rem/);
assert.ok(!/px/.test(css), "no px in type tokens, so browser text zoom still works");
assert.throws(() => typeTokens([["tiny", 400, 9, 11]]), /below HIG minimum/);
console.log("OK: 11 rem-based type tokens generated; sub-minimum sizes rejected");
// Use: .price { font: var(--type-headline); }  .allergens { font: var(--type-footnote); }
