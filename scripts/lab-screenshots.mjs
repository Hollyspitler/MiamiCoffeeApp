// Screenshots 66+ for the lab features: story link, Allergen Ripple, Mystery Cup, recall alert, label reading, bigger menu, grouped picker.
// Run: npm run build && PW_CHROMIUM=/path/to/chrome node scripts/lab-screenshots.mjs   Output: demo-screenshots/66-*.png ...
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname, out = `${root}demo-screenshots`;
const PORT = 4192, BASE = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const phone = { ...devices["iPhone 13"], deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US" };
const files = [];
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ ...phone, ...opts });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-10T14:30:00Z"));
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  return page;
}
const shot = async (page, name, full = false) => { await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${name}.png`, fullPage: full }); files.push(`${name}.png`); };
const scrollTo = (page, sel, off = 120) => page.locator(sel).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), off);
const ev = (page) => page.emulateMedia({ reducedMotion: "no-preference" });

try {
  let page = await newPage();
  await page.goto(`${BASE}/#home`); await page.locator("#story-strip").waitFor();
  await scrollTo(page, "#story-strip", 430); await shot(page, "66-home-with-our-story-link");
  await page.locator("#story-strip").click(); await page.locator("#view-story").waitFor();
  await shot(page, "67-our-story-online-only");

  // Allergen Ripple
  page = await newPage(); await ev(page);
  await page.goto(`${BASE}/#demo`); await page.locator("#demo-ripple").waitFor();
  await scrollTo(page, "#demo-ripple", 125); await shot(page, "68-ripple-before-pick-a-change");
  await page.locator('[data-preset="oat"]').click();
  await page.locator("#ripple-run").click();
  await page.locator("#ripple-summary").waitFor();
  await scrollTo(page, "#ripple-summary", 140); await page.waitForTimeout(150); await shot(page, "69-ripple-items-lighting-up");
  await page.waitForTimeout(2500); await scrollTo(page, "#ripple-summary", 140); await shot(page, "70-ripple-affected-items-and-options");
  await scrollTo(page, "#ripple-ops", 100); await shot(page, "71-ripple-draft-proposal-and-approve");
  await page.locator("#ripple-approve").click(); await page.locator("#ripple-approved").waitFor();
  await scrollTo(page, "#ripple-approved", 100); await shot(page, "72-ripple-after-approve-demo-menu-only");

  // Mystery Cup
  await page.request.post(`${BASE}/api/poll`, { data: { reset: true, code: "class-demo" }, headers: { origin: BASE } });
  const big = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, timezoneId: "America/New_York" });
  const pres = await big.newPage(); await pres.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  await pres.goto(`${BASE}/#present`); await pres.locator("#mystery-code").waitFor();
  await pres.locator("#mystery-code").fill("class-demo"); await pres.locator("#mystery-start").click();
  await pres.locator("#mystery-stage").getByText(/hidden/i).waitFor();
  await scrollTo(pres, "#mystery-present", 150); await shot(pres, "73-mystery-cup-presenter-question");
  const p1 = await newPage(), p2 = await newPage();
  for (const p of [p1, p2]) { await p.goto(`${BASE}/#class`); await p.locator("#mystery-form").waitFor({ timeout: 12000 }); }
  await scrollTo(p1, "#mystery-box", 125);
  await p1.locator('#mystery-form input[value="milk"]').check(); await p1.locator('#mystery-form input[value="tree-nuts"]').check();
  await shot(p1, "74-mystery-cup-phone-voting");
  await p1.locator("#mystery-submit").click(); await p1.locator("#mystery-sent").waitFor();
  await p2.locator("#mystery-none").check(); await p2.locator("#mystery-submit").click(); await p2.locator("#mystery-sent").waitFor();
  await pres.getByText(/2 guesses in/).waitFor({ timeout: 12000 });
  await pres.locator("#mystery-reveal").click(); await pres.locator("#mystery-counts").waitFor();
  await scrollTo(pres, "#mystery-stage", 150); await shot(pres, "75-mystery-cup-presenter-reveal-with-counts");
  await p1.locator("#mystery-result").waitFor({ timeout: 12000 }); await scrollTo(p1, "#mystery-box", 125); await shot(p1, "76-mystery-cup-phone-after-reveal");
  await page.request.post(`${BASE}/api/poll`, { data: { reset: true, code: "class-demo" }, headers: { origin: BASE } });

  // Recall alert
  const rp = await newPage();
  await rp.goto(`${BASE}/#demo`); await rp.locator("#demo-recall").waitFor();
  await scrollTo(rp, "#demo-recall", 90); await shot(rp, "77-recall-demo-before-simulating");
  await rp.locator("#recall-simulate").click(); await rp.locator("#recall-banner").waitFor();
  await rp.evaluate(() => window.scrollTo(0, 0)); await shot(rp, "78-recall-alert-banner-on-phone");

  // Console label reading
  const cp = await newPage();
  await cp.goto(`${BASE}/console/`);
  const f = cp.locator("#signin"); await f.getByLabel("Email").fill("owner@local.test"); await f.getByLabel("Password").fill("local-password-1");
  await cp.getByRole("button", { name: "Log in", exact: true }).click();
  await cp.getByRole("heading", { name: "Chat with an agent" }).waitFor();
  await cp.getByRole("button", { name: "Owner tools" }).click(); await cp.locator("#tool-labelread").waitFor();
  await scrollTo(cp, "#tool-labelread", 165); await shot(cp, "79-console-label-read-upload-or-sample");
  await cp.locator("#labelread-sample").click(); await cp.locator("#labelread-result").waitFor();
  await scrollTo(cp, "#labelread-result", 165); await shot(cp, "80-console-label-read-extracted-allergens");
  await scrollTo(cp, "#labelread-affected", 200); await shot(cp, "81-console-label-read-affected-items");
  await cp.locator("#labelread-create").click(); await cp.locator("#labelread-proposal .proposal, #labelread-proposal").first().waitFor();
  await cp.waitForTimeout(800); await scrollTo(cp, "#labelread-proposal", 260); await shot(cp, "82-console-label-read-proposal-created");

  // Bigger menu and the grouped picker
  const mp = await newPage();
  await mp.goto(`${BASE}/#menu`); await mp.locator("#cat-wraps-salads").waitFor();
  await scrollTo(mp, "#cat-wraps-salads", 190); await shot(mp, "83-bigger-menu-wraps-and-salads");
  await scrollTo(mp, "#cat-breakfast", 190); await shot(mp, "84-bigger-menu-breakfast");
  await mp.getByRole("switch", { name: "I have an allergy" }).click(); await mp.locator("dialog#allergy-picker").waitFor();
  await mp.locator("dialog#allergy-picker details", { hasText: "Fruits" }).locator("summary").click();
  await mp.locator("dialog#allergy-picker").evaluate((d) => { d.scrollTop = 0; });
  await mp.locator("dialog#allergy-picker details", { hasText: "Other ingredients" }).locator("summary").click();
  await mp.locator("dialog#allergy-picker").evaluate((d) => { d.scrollTop = 520; });
  await shot(mp, "85-grouped-allergy-picker");
  await mp.locator("#picker-search").fill("pine"); await shot(mp, "86-allergy-picker-search-pineapple");
  console.log(files.join("\n"));
} finally { await browser.close(); server.kill(); }
