// Hot Miami theme: every text/background and UI pair in public/styles.css, light AND dark, against WCAG 2.2 AA
// (4.5:1 for text, 3:1 for the edges of controls and icons). The tokens are read from the stylesheet itself, so a
// colour change that breaks contrast fails here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../public/styles.css", import.meta.url), "utf8");
const block = (re) => Object.fromEntries([...re.exec(css)[1].matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));
const light = block(/:root \{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/@media \(prefers-color-scheme: dark\) \{\s*:root \{([\s\S]*?)\n  \}/) };

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// [foreground token or hex, background token or hex, minimum, what it is]
const TEXT = [
  ["text", "bg", 4.5, "body text"], ["text", "surface", 4.5, "text on cards"], ["muted", "bg", 4.5, "muted text"], ["muted", "surface", 4.5, "muted text on cards"],
  ["brand", "bg", 4.5, "headings"], ["accent", "bg", 4.5, "links and accent text"], ["accent", "surface", 4.5, "accent text on cards"], ["accent", "accent-soft", 4.5, "accent text on soft pink"],
  ["text", "accent-soft", 4.5, "text on soft pink"], ["muted", "accent-soft", 4.5, "muted text on soft pink"],
  ["on-accent", "accent", 4.5, "primary button"], ["on-panel", "panel", 4.5, "top bar, tab bar, hero and MenuGuard text"], ["on-panel-accent", "panel-accent", 4.5, "active tab"],
  ["panel-accent", "panel", 4.5, "pink text on espresso"], ["sun", "panel", 4.5, "gold text on espresso"], ["#2a1a10", "sun", 4.5, "gold buttons"], ["on-panel", "panel-field", 4.5, "language select"],
  ["sold", "bg", 4.5, "sold-out tag"], ["sold", "surface", 4.5, "sold-out tag on cards"], ["ok", "bg", 4.5, "allergy OK line"], ["ok", "surface", 4.5, "demo verdict"], ["warn-text", "warn-bg", 4.5, "may-contain warning"],
  ["ocean", "bg", 4.5, "ocean accent text"], ["ocean", "surface", 4.5, "ocean accent text on cards"], ["text", "ocean-soft", 4.5, "text on ocean tint"],
  ["#fff3e4", "#2a1a10", 4.5, "hero text over the darkest overlay"],
];
const UI = [
  ["ui-edge", "bg", 3, "control borders on the page"], ["ui-edge", "surface", 3, "control borders on cards"], ["accent", "bg", 3, "focus ring"], ["sun", "panel", 3, "focus ring on espresso"],
  ["#8d7362", "panel", 3, "switch track (off) on the top bar"], ["#ff8fb4", "panel", 3, "switch track (on) on the top bar"], ["on-panel", "panel", 3, "language select border"],
];

for (const [name, tokens] of [["light", light], ["dark", dark]]) {
  const get = (v) => (v.startsWith("#") ? v : tokens[v]);
  test(`theme (${name}): text pairs meet WCAG AA 4.5:1`, () => {
    const bad = [];
    for (const [fg, bg, min, what] of TEXT) {
      const [a, b] = [get(fg), get(bg)];
      assert.ok(a && b, `unknown token in "${what}": ${fg} / ${bg}`);
      const r = ratio(a, b);
      if (r < min) bad.push(`${what}: ${fg} ${a} on ${bg} ${b} = ${r.toFixed(2)}:1 (needs ${min})`);
    }
    assert.deepEqual(bad, []);
  });
  test(`theme (${name}): control edges and focus rings meet 3:1`, () => {
    const bad = [];
    for (const [fg, bg, min, what] of UI) {
      const r = ratio(get(fg), get(bg));
      if (r < min) bad.push(`${what}: ${fg} on ${bg} = ${r.toFixed(2)}:1 (needs ${min})`);
    }
    assert.deepEqual(bad, []);
  });
}

test("theme: tokens exist in both modes and the 44px tap size is kept", () => {
  for (const k of ["bg", "surface", "text", "muted", "brand", "accent", "on-accent", "panel", "on-panel", "ui-edge", "sun", "ocean"]) {
    assert.ok(light[k], `light --${k}`);
    assert.ok(dark[k], `dark --${k}`);
  }
  assert.match(css, /--tap:\s*2\.75rem/);
  assert.match(css, /:focus-visible\s*\{\s*outline:\s*3px solid/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /prefers-reduced-transparency/);
});
