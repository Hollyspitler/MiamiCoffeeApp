// Screenshots for the class pitch: Hot Miami theme, new menu, story, hours, class demo pages, integrations. Local server with fakes only.
// Run: npm run build && PW_CHROMIUM=/path/to/chrome node scripts/class-screenshots.mjs   Output: demo-screenshots/40-*.png ...
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname, out = `${root}demo-screenshots`;
const PORT = 4191, BASE = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const phone = { ...devices["iPhone 13"], deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US" };
const files = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ ...phone, ...opts });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-10T14:30:00Z")); // Thursday 9:30 a.m. in Miami
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  return page;
}
const shot = async (page, name, full = false) => { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${name}.png`, fullPage: full }); files.push(`demo-screenshots/${name}.png`); };
const scrollTo = (page, sel, off = 150) => page.locator(sel).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), off);

try {
  let page = await newPage();
  await page.goto(`${BASE}/`); await page.locator("#view-home .hero-title").waitFor();
  await shot(page, "40-hot-miami-home");
  await page.getByRole("switch", { name: "I have an allergy" }).waitFor();
  await page.goto(`${BASE}/#menu`); await page.locator("#cat-iced-coffee").waitFor();
  for (const [c, n] of [["espresso", "41-menu-espresso-classics"], ["iced-coffee", "42-menu-iced-coffee"], ["smoothies", "43-menu-smoothies-batidos"], ["cookies", "44-menu-bakery-cookies"], ["donuts", "45-menu-bakery-donuts"], ["pastries", "46-menu-pastelitos-croissants"]]) {
    await scrollTo(page, `#cat-${c}`, 190); await shot(page, n);
  }
  await page.locator('article.card[data-item="mamey-batido"] button, article.card[data-item="mamey-batido"] .card-title').first().click();
  await shot(page, "47-item-sheet-illustration-mamey");
  await page.keyboard.press("Escape");
  await page.goto(`${BASE}/#story`); await page.locator(".cofounder-card").first().waitFor();
  await shot(page, "48-our-story-cofounders", true);
  await page.goto(`${BASE}/#visit`); await page.locator(".hours-summary").waitFor();
  await shot(page, "49-visit-new-hours-address");
  const dark = await newPage({ colorScheme: "dark" });
  await dark.goto(`${BASE}/`); await dark.locator("#view-home .hero-title").waitFor();
  await shot(dark, "50-hot-miami-home-dark-mode");

  // Class demo: presenter (big screen) and two phones voting
  await page.request.post(`${BASE}/api/poll`, { data: { reset: true, code: "class-demo" }, headers: { origin: BASE } });
  const big = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, timezoneId: "America/New_York" });
  const pres = await big.newPage(); await pres.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  await pres.goto(`${BASE}/#present`); await pres.locator(".qr-big svg.qr").waitFor();
  await shot(pres, "51-presenter-qr-page-and-live-poll-empty");
  const voter = await newPage(); await voter.goto(`${BASE}/#class`); await voter.locator(".vote-options").waitFor();
  await shot(voter, "52-class-hub-and-poll-voting", true);
  await voter.getByRole("button", { name: /Vote: Mamey/ }).click(); await voter.locator(".poll-bars").waitFor();
  const v2 = await newPage(); await v2.goto(`${BASE}/#class`); await v2.getByRole("button", { name: /Vote: Guava/ }).click();
  const v3 = await newPage(); await v3.goto(`${BASE}/#class`); await v3.getByRole("button", { name: /Vote: Mamey/ }).click();
  await voter.evaluate(() => window.scrollTo(0, 0)); await shot(voter, "53-poll-results-on-phone");
  await pres.waitForTimeout(3500); await shot(pres, "54-presenter-live-poll-results");

  // Allergy ticket
  const tk = await newPage();
  await tk.addInitScript(() => localStorage.setItem("allergySafe", JSON.stringify({ on: true, avoid: ["milk", "tree-nuts", "sesame", "cinnamon"] })));
  await tk.goto(`${BASE}/#ticket`); await tk.locator("#ticket-qr svg").waitFor(); await shot(tk, "55-allergy-ticket-qr-3-languages", true);
  // Health score
  const hs = await newPage(); await hs.goto(`${BASE}/#health`);
  await hs.getByRole("button", { name: "Sample: needs work" }).click(); await hs.locator("#health-score").waitFor(); await scrollTo(hs, ".score-card", 150); await shot(hs, "56-menu-health-score-needs-work");
  await hs.getByRole("button", { name: "Sample: well labeled" }).click(); await scrollTo(hs, ".score-card", 150); await shot(hs, "57-menu-health-score-well-labeled");
  // Staff
  const sq = await newPage(); await sq.goto(`${BASE}/#staff`);
  for (let i = 0; i < 5; i++) await sq.locator(`input[name=q${i}][value="${i === 1 ? 0 : 1}"]`).check();
  await sq.locator(".checklist input").nth(0).check(); await sq.locator(".checklist input").nth(1).check();
  await sq.getByRole("button", { name: "Check my answers" }).click(); await sq.locator(".quiz-score").waitFor(); await shot(sq, "58-staff-checklist-and-quiz-result", true);
  // Tent
  const tt = await newPage(); await tt.goto(`${BASE}/#tent`); await tt.locator(".print-card svg.qr").first().waitFor(); await shot(tt, "59-table-tent-and-allergy-card", true);
  // Owner tools (demo)
  const ot = await newPage(); await ot.goto(`${BASE}/#tools`); await ot.locator("#tool-week").waitFor();
  await ot.locator("#label-product").selectOption("oat-milk"); await ot.getByRole("button", { name: "Check this label" }).click(); await ot.locator("#tool-label .alert").waitFor();
  await scrollTo(ot, "#tool-label .alert", 200); await shot(ot, "60-supplier-label-recheck-alert");
  await ot.getByRole("button", { name: "Sync from a sample Square catalog" }).click(); await ot.locator("#tool-square .item-diff").waitFor(); await scrollTo(ot, "#tool-square .item-diff", 260); await shot(ot, "61-square-sync-proposal");
  await ot.getByRole("button", { name: "Make draft items" }).click(); await ot.locator("#tool-import .item-diff").waitFor(); await scrollTo(ot, "#tool-import .item-diff", 260); await shot(ot, "62-photo-import-draft-items");
  await ot.evaluate(() => window.scrollTo(0, 0)); await scrollTo(ot, "#tool-week", 150); await shot(ot, "63-this-week-owner-checklist");
  await ot.locator("#tool-label").getByRole("button", { name: "Approve (demo only)" }).click(); await ot.getByRole("button", { name: "Load the report" }).click(); await ot.locator("#audit-out table").waitFor(); await scrollTo(ot, "#audit-out table", 200); await shot(ot, "64-allergen-audit-report");
  // Spanish home
  const es = await newPage({ locale: "es-US" }); await es.goto(`${BASE}/?lang=es`); await es.locator("#view-home .hero-title").waitFor(); await shot(es, "65-home-espanol");
} finally { await browser.close(); server.kill(); }
console.log(files.join("\n"));
