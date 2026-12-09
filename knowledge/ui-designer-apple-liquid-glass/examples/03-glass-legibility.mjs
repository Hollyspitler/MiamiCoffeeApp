// Example 3: why clear glass over a bright photo needs the HIG's 35% dark dimming layer.
// We composite: photo colour → (optional) 35% black dim → glass tint at some opacity, then measure
// contrast of white label text on the result with the WCAG formula.
// Run: node knowledge/ui-designer-apple-liquid-glass/examples/03-glass-legibility.mjs
import assert from "node:assert/strict";
import { contrast } from "./01-contrast-check.mjs";

const toRgb = (h) => h.replace("#", "").match(/../g).map((x) => parseInt(x, 16));
const toHex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const over = (top, alpha, under) => toRgb(under).map((u, i) => toRgb(top)[i] * alpha + u * (1 - alpha)); // "source-over"
const layer = (top, alpha, under) => toHex(over(top, alpha, under));

export function labelContrast({ photo, dim = 0, tint = "#FFFFFF", tintAlpha = 0.15, text = "#FFFFFF" }) {
  let bg = photo;
  if (dim) bg = layer("#000000", dim, bg);
  bg = layer(tint, tintAlpha, bg);
  return contrast(text, bg);
}

const brightLatteArt = "#E8D9C4", darkEspresso = "#2A1A10";
const cases = [
  ["bright photo, clear glass, no dim", { photo: brightLatteArt }],
  ["bright photo, clear glass, 35% dim", { photo: brightLatteArt, dim: 0.35 }],
  ["bright photo, 35% dim + dark tint", { photo: brightLatteArt, dim: 0.35, tint: "#000000", tintAlpha: 0.25 }],
  ["dark photo, clear glass, no dim", { photo: darkEspresso }],
];
const results = cases.map(([name, c]) => [name, labelContrast(c)]);
for (const [name, r] of results) console.log(`${r >= 4.5 ? "PASS" : "FAIL"}  ${r.toFixed(2)}:1  white label — ${name}`);

assert.ok(results[0][1] < 1.5, "white on clear glass over a bright photo is unreadable");
assert.ok(results[1][1] < 4.5, "the 35% dim alone isn't enough for small white text on this photo");
assert.ok(results[2][1] >= 4.5, "dim + darker tint reaches AA");
assert.ok(results[3][1] >= 4.5, "over dark content no dim is needed (as the HIG says)");
console.log("OK: bright backgrounds need the dim layer AND a darker tint (or regular glass / a solid fallback) for small text");
/* CSS this leads to:
.glass-clear { background: rgb(0 0 0 / .25); backdrop-filter: blur(16px); }
.glass-clear.over-bright::before { content: ""; position: absolute; inset: 0; background: rgb(0 0 0 / .35); border-radius: inherit; }
@media (prefers-reduced-transparency: reduce) { .glass-clear { background: var(--surface-strong); backdrop-filter: none; } }
*/
