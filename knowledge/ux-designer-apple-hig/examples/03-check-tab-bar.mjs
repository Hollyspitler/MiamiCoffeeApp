// Example 3 check: parse the tab bar markup and verify the HIG + accessibility rules from docs/tab-bars-and-navigation.md.
// Run: npm i -D jsdom && node knowledge/ux-designer-apple-hig/examples/03-check-tab-bar.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
let JSDOM;
try { ({ JSDOM } = await import("jsdom")); } catch { console.error("Install first: npm i -D jsdom"); process.exit(1); }

const html = readFileSync(new URL("./03-tab-bar.html", import.meta.url), "utf8");
const { document } = new JSDOM(html).window;

export function checkTabBar(doc) {
  const p = [];
  const nav = doc.querySelector("nav");
  if (!nav?.getAttribute("aria-label")) p.push("nav needs an aria-label");
  const tabs = [...nav.querySelectorAll("a")];
  if (tabs.length < 2 || tabs.length > 5) p.push(`${tabs.length} tabs: keep it small and avoid a More overflow`);
  if (tabs.filter((a) => a.getAttribute("aria-current") === "page").length !== 1) p.push("exactly one tab needs aria-current=page");
  for (const a of tabs) {
    const label = a.textContent.trim();
    if (!label) p.push(`${a.href}: tab needs a visible text label`);
    if (label.split(/\s+/).length > 1) p.push(`"${label}": use single-word labels`);
    for (const svg of a.querySelectorAll("svg")) if (svg.getAttribute("aria-hidden") !== "true") p.push(`"${label}": icon must be aria-hidden`);
    if (a.hasAttribute("disabled") || a.getAttribute("aria-disabled") === "true" || a.hidden) p.push(`"${label}": never disable or hide tabs`);
    if (/^javascript:|#$/.test(a.getAttribute("href"))) p.push(`"${label}": tabs navigate; actions belong in the page`);
  }
  const css = doc.querySelector("style")?.textContent ?? "";
  if (!/min-height:\s*(4[4-9]|[5-9]\d)px/.test(css)) p.push("tab hit area must be at least 44px tall");
  if (!/safe-area-inset-bottom/.test(css)) p.push("respect the bottom safe area");
  if (!/:focus-visible/.test(css)) p.push("needs a visible focus style");
  return p;
}

assert.deepEqual(checkTabBar(document), []);

const broken = new JSDOM(`<nav><a href="#">Order now</a><a href="/menu" aria-disabled="true"><svg></svg>Menu</a></nav><style></style>`).window.document;
const found = checkTabBar(broken);
console.log(found.map((x) => " - " + x).join("\n"));
assert.equal(found.length, 9);
console.log("OK: our tab bar passes; the broken one fails 9 HIG/accessibility rules");
