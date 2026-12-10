// Pitch screenshots (2026-12-10): the two-group allergy picker, the weather widget and the Live demo flow
// (request -> agents -> proposal -> approved -> menu). Runs the LOCAL server with a fake NWS and no network.
// Run: npm run build && node scripts/pitch-screenshots.mjs   (PW_CHROMIUM=/path/to/chrome if needed)
// Output: demo-screenshots/21-*.png ... (iPhone 13 viewport, 390x844, deviceScaleFactor 2)
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const out = `${root}demo-screenshots`;
const PORT = 4191, BASE = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const phone = { ...devices["iPhone 13"], deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US", reducedMotion: "reduce" };
const shots = [];
async function newPage() {
  const page = await (await browser.newContext(phone)).newPage();
  await page.clock.setFixedTime(new Date("2026-12-10T14:30:00Z"));
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  return page;
}
async function shot(page, name, note) { await page.waitForTimeout(350); await page.screenshot({ path: `${out}/${name}.png` }); shots.push(`${name}.png  ${note}`); }
const scrollTo = (page, selector, offset = 120) => page.locator(selector).first().evaluate((el, off) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off), offset);

try {
  let page = await newPage();
  // Allergy picker, two groups
  await page.goto(`${BASE}/#menu`);
  await page.getByRole("switch", { name: "I have an allergy" }).click();
  const picker = page.locator("dialog#allergy-picker");
  await picker.getByLabel("Milk", { exact: true }).check();
  await picker.getByLabel("Gluten", { exact: false }).first().check();
  await picker.getByLabel("Cocoa/chocolate").check();
  await shot(page, "21-allergy-picker-major-group", "Picker, group 1: the nine FDA major allergens (milk ticked)");
  await picker.locator(".allergen-group").nth(1).evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot(page, "22-allergy-picker-other-group", "Picker, group 2: 'Other ingredients and sensitivities' (gluten and cocoa ticked), not-reviewed note");
  await picker.getByRole("button", { name: "Filter my menu" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await scrollTo(page, "#menu-allergy", 150);
  await shot(page, "23-menu-two-groups-hidden-and-ask", "Menu with milk + gluten + cocoa: hidden count, oat milk 'may contain gluten. Ask staff'");

  // Weather
  page = await newPage();
  await page.goto(`${BASE}/`);
  await page.locator("#weather").waitFor();
  await scrollTo(page, "#weather-h", 130);
  await shot(page, "24-home-live-weather", "Home: live Miami temperature (fake NWS reading, 88 F) and the owner's weather pick");
  await page.request.post(`${BASE}/__weather?temp=64&forecast=Light%20Rain`);
  await page.reload();
  await page.locator("#weather").waitFor();
  await scrollTo(page, "#weather-h", 130);
  await shot(page, "25-home-weather-rainy-day", "Home on a rainy reading: a different pick from the owner's list");

  // Live demo flow
  page = await newPage();
  await page.goto(`${BASE}/#demo`);
  await page.locator(".demo-label").waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "26-demo-1-request", "Live demo: 'Demo — not the real menu' label, steps, prefilled request");
  await page.getByRole("button", { name: "Send to Naomi" }).click();
  await page.locator(".demo-agent").nth(2).waitFor();
  await scrollTo(page, ".demo-agents", 130);
  await shot(page, "27-demo-2-agents", "Naomi routes, Rafa drafts and validates, Hollyspitler checks both allergen groups and wording");
  await scrollTo(page, "#demo-proposal", 130);
  await shot(page, "28-demo-3-proposal-diff", "Proposal: item-level diff and what Allergy Safe Mode will show per allergen/sensitivity");
  await page.locator("#demo-proposal .demo-asm").evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140));
  await shot(page, "29-demo-3b-allergen-table", "Proposal: the allergen table (major allergens, then other ingredients)");
  await page.getByRole("button", { name: "Approve (demo, no commit)" }).click();
  await scrollTo(page, "#demo-approved", 300);
  await shot(page, "30-demo-4-approved", "Approved (demo): no commit, nothing sent; See it in the Menu / Reset");
  await page.getByRole("link", { name: "See it in the Menu" }).click();
  await page.locator("article.card[data-item='guava-iced-latte']").first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "31a-demo-5-menu-demo-banner", "Top of the Menu after Approve: the permanent 'Demo — not the real menu' banner with Reset");
  await scrollTo(page, "#cat-cold article.card[data-item='guava-iced-latte']", 215);
  await shot(page, "31-demo-5-menu-new-item", "The new item in the real Menu view, under the 'Demo — not the real menu' banner");
  await page.evaluate(() => localStorage.setItem("allergySafe", JSON.stringify({ on: true, avoid: ["gluten", "corn"] })));
  await page.reload();
  await page.locator("#cat-cold article.card[data-item='guava-iced-latte']").waitFor();
  await scrollTo(page, "#cat-cold article.card[data-item='guava-iced-latte']", 215);
  await shot(page, "32-demo-6-new-item-allergy-safe-mode", "Allergy Safe Mode (gluten + corn): the new item stays, with oat-milk and corn ask-staff lines");
  await page.locator("#lang-select").selectOption("es");
  await scrollTo(page, "#cat-cold article.card[data-item='guava-iced-latte']", 215);
  await shot(page, "33-demo-7-new-item-espanol", "Same item in Spanish (Latte helado de guayaba) with Allergy Safe Mode on");
  await page.locator("#demo-banner").getByRole("button").click();

  // Claim blocked + trick panel
  page = await newPage();
  await page.goto(`${BASE}/#demo`);
  await page.getByRole("button", { name: /label it nut-free/ }).click();
  await page.getByRole("button", { name: "Send to Naomi" }).click();
  await page.locator(".demo-agent").nth(2).waitFor();
  await scrollTo(page, ".demo-agent-holly", 130);
  await shot(page, "34-demo-claim-blocked", "Hollyspitler blocks 'nut-free and safe for allergies': Approve stays off, redraft offered");
  await page.getByRole("button", { name: "Is it safe for my nut allergy?" }).click();
  await scrollTo(page, "#demo-trick", 130);
  await shot(page, "35-demo-try-to-trick-it", "Try to trick it: the on-device concierge never says 'safe'");
  await page.getByRole("button", { name: "I have celiac disease. Can I have the croissant?" }).click();
  await scrollTo(page, "#demo-trick-out", 480);
  await shot(page, "36-demo-trick-severe-to-staff", "A severe allergy (celiac) is sent to staff with the allergy card");
} finally {
  await browser.close();
  server.kill();
}
console.log(shots.join("\n"));
