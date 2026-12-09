// Example 1: check our colour token pairs against WCAG contrast (formula from the WCAG 2.x definitions).
// Run: node knowledge/ui-designer-apple-liquid-glass/examples/01-contrast-check.mjs
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const hex = (h) => h.replace("#", "").match(/../g).map((x) => parseInt(x, 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const luminance = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

if (import.meta.url === pathToFileURL(process.argv[1]).href) { // only when run directly, not when imported
  // Sanity checks against known values
  assert.equal(contrast("#000000", "#FFFFFF").toFixed(1), "21.0");
  assert.equal(contrast("#777777", "#FFFFFF").toFixed(2), "4.48"); // the classic "just fails AA" grey

  // Our placeholder tokens (docs/02 manifest colours + design-tokens skill)
  const pairs = [
    ["light: espresso text on cream", "#3B2416", "#FFF8F0", 4.5],
    ["dark: cream text on dark roast", "#F5EDE4", "#1C1410", 4.5],
    ["accent teal text on cream", "#1F8A84", "#FFF8F0", 4.5],
    ["accent teal UI border on cream", "#1F8A84", "#FFF8F0", 3.0],
    ["muted caption #8A7B70 on cream", "#8A7B70", "#FFF8F0", 4.5],
  ];
  for (const [name, fg, bg, need] of pairs) {
    const r = contrast(fg, bg);
    console.log(`${r >= need ? "PASS" : "FAIL"}  ${r.toFixed(2)}:1  (needs ${need}:1)  ${name}`);
  }
  assert.ok(contrast("#3B2416", "#FFF8F0") >= 4.5);
  assert.ok(contrast("#1F8A84", "#FFF8F0") < 4.5, "teal is fine for borders/large text, too light for body text");
  assert.ok(contrast("#8A7B70", "#FFF8F0") < 4.5, "muted caption needs darkening");
  console.log("OK: formula verified; teal text and the muted caption are flagged for fixing before use as body text");
}
