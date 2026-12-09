// Example 1: audit planned controls against HIG (44×44 default, 28×28 minimum, 12/24 pt spacing)
// and WCAG 2.2 2.5.8 (24×24 CSS px). Feed it the sizes from a design spec or from the DOM.
// Run: node knowledge/ux-designer-apple-hig/examples/01-target-size-audit.mjs
import assert from "node:assert/strict";

export function auditTarget({ name, w, h, gap = 0, bezel = true }) {
  const issues = [];
  if (w < 24 || h < 24) issues.push("FAIL WCAG 2.5.8 (< 24×24)");
  if (w < 28 || h < 28) issues.push("below HIG minimum 28×28");
  else if (w < 44 || h < 44) issues.push("below HIG default 44×44 (our house rule)");
  const wantGap = bezel ? 12 : 24;
  if (gap < wantGap) issues.push(`spacing ${gap} < ~${wantGap} recommended for ${bezel ? "bezeled" : "borderless"} controls`);
  return { name, ok: issues.length === 0, issues };
}

const spec = [
  { name: "Tab: Menu", w: 96, h: 49, gap: 12 },
  { name: "Filter chip: Dairy-free", w: 112, h: 44, gap: 12 },
  { name: "Close (×) on item sheet", w: 22, h: 22, gap: 8, bezel: false },
  { name: "Allergen info link", w: 120, h: 32, gap: 24, bezel: false },
  { name: "Approve button (owner)", w: 140, h: 48, gap: 16 },
];
const report = spec.map(auditTarget);
for (const r of report) console.log(`${r.ok ? "OK  " : "FIX "} ${r.name}${r.ok ? "" : " — " + r.issues.join("; ")}`);

assert.equal(report.filter((r) => r.ok).length, 3);
assert.deepEqual(report[2].issues, ["FAIL WCAG 2.5.8 (< 24×24)", "below HIG minimum 28×28", "spacing 8 < ~24 recommended for borderless controls"]);
assert.deepEqual(report[3].issues, ["below HIG default 44×44 (our house rule)"]);
console.log("OK: tiny sheet close button and short allergen link flagged; fix by padding the hit area to 44×44 without changing the icon size");
/* Fix pattern (CSS): .close { width: 44px; height: 44px; display: grid; place-items: center; } .close svg { width: 16px; } */
