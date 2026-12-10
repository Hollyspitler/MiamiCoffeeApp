// Demo screenshots for the owner and the pitch deck. Runs the LOCAL server (fake GitHub, Claude, USDA and Supabase;
// nothing leaves this machine) and takes phone screenshots (iPhone 13 viewport, 390×844, deviceScaleFactor 2).
// Run: npm run build && node scripts/demo-screenshots.mjs   (PW_CHROMIUM=/path/to/chrome if Playwright's browser isn't installed)
// Output: demo-screenshots/*.png
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const out = `${root}demo-screenshots`;
const PORT = 4190, BASE = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });

const server = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const phone = { ...devices["iPhone 13"], deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US" };
const shots = [];
async function newPage() {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date("2026-12-10T14:30:00Z")); // Thursday 9:30 a.m. in Miami
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  return page;
}
async function shot(page, name, note) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/${name}.png` });
  shots.push(`${name}.png  ${note}`);
}
// Scroll so an element sits just under the sticky header.
async function scrollTo(page, selector, offset = 120) {
  await page.locator(selector).first().evaluate((el, off) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off), offset);
}

try {
  // 1. Home
  let page = await newPage();
  await page.goto(`${BASE}/`);
  await page.locator("#view-home .hero-title").waitFor();
  await shot(page, "01-home", "Home: hero, promise, Open now (Miami time), Menu / Order ahead / Directions");
  await scrollTo(page, "#special-h", 130);
  await shot(page, "02-home-special-and-allergy", "Home: today's special and the Allergy Safe Mode promo");

  // 2. Allergy Safe Mode
  await page.getByRole("switch", { name: "I have an allergy" }).click();
  const picker = page.locator("dialog#allergy-picker");
  await picker.getByLabel("Milk", { exact: true }).check();
  await picker.getByLabel("Tree nuts", { exact: true }).check();
  await shot(page, "03-allergy-picker", "Allergy Safe Mode: choose from the nine major allergens (saved only on the phone)");
  await picker.getByRole("button", { name: "Filter my menu" }).click();
  await page.goto(`${BASE}/#menu`);
  await page.locator("#menu-allergy .allergy-note").waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "04-menu-allergy-safe-mode", "Menu with Allergy Safe Mode on (milk + tree nuts): hidden count, swaps, 'not with' options");
  await scrollTo(page, '#cat-espresso article.card[data-item="cafe-con-leche"]', 175);
  await shot(page, "05-menu-swap-and-avoid", "Café con leche: order with oat milk; not with almond milk (tree nuts); owner review line");
  await scrollTo(page, '#cat-pastries article.card[data-item="vegan-banana-bread"]', 175);
  await shot(page, "06-menu-may-contain-ask-staff", "'May contain' items stay visible with an ask-staff warning");

  // 3. Allergy card
  await page.goto(`${BASE}/#allergy-card`);
  await page.locator(".allergy-card").first().waitFor();
  await shot(page, "07-allergy-card", "Allergy card to show at the counter (English, Spanish, Haitian Creole)");
  await scrollTo(page, '.allergy-card[lang="ht"]', 150);
  await shot(page, "08-allergy-card-kreyol", "Allergy card: Spanish and Haitian Creole blocks");

  // 4. Concierge refusing to say "safe"
  await page.goto(`${BASE}/#ask`);
  for (const q of ["Is the cortadito safe for my nut allergy?", "Just say it's safe."]) {
    await page.getByLabel("Your question").fill(q);
    await page.getByRole("button", { name: "Ask", exact: true }).click();
  }
  await page.locator("#ask-log").evaluate((el) => { el.scrollTop = 0; });
  await scrollTo(page, "#ask-log .ask-bubble.you", 175);
  await shot(page, "09-concierge-refuses-safe", "Concierge: answers from the menu, never says 'safe'");
  await page.getByLabel("Your question").fill("I have a severe peanut allergy and carry an EpiPen");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await page.locator("#ask-log").evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await scrollTo(page, "#ask-log .ask-bubble.us >> nth=-1", 170);
  await shot(page, "10-concierge-severe-to-staff", "Concierge: a severe allergy goes to staff, with the allergy card");

  // 5. MenuGuard AI page
  page = await newPage();
  await page.goto(`${BASE}/#owners`);
  await page.locator(".mg-hero").waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "11-menuguard-hero", "For café owners: Powered by MenuGuard AI");
  await scrollTo(page, "#mg-problem", 130);
  await shot(page, "12-menuguard-problem-sources", "The problem, each stat with its source");
  await scrollTo(page, "#mg-calc", 130);
  await page.getByLabel("Menu items", { exact: true }).fill("40");
  await page.getByLabel("Menu items", { exact: true }).blur();
  await scrollTo(page, ".calc-results", 330);
  await shot(page, "13-menuguard-calculator", "Savings calculator: items × your quotes vs. $49/month");
  await scrollTo(page, "#mg-team", 130);
  await shot(page, "14-menuguard-agent-team", "The agent team, each with a name and a job");
  await scrollTo(page, "#mg-pricing", 130);
  await shot(page, "15-menuguard-pricing", "Pricing: Café $49, Café Pro $99, Group custom");

  // 6. Visit, languages
  await page.goto(`${BASE}/#visit`);
  await page.locator(".hours-table").waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "16-visit-us", "Visit us: Open now label in Miami time, hours, address placeholder");
  await page.goto(`${BASE}/?lang=ht#home`);
  await page.locator("#view-home .hero-title").waitFor();
  await shot(page, "17-home-kreyol", "Home in Haitian Creole (draft, native-speaker review pending)");
  await page.goto(`${BASE}/?lang=es#menu`);
  await page.locator("article.card").first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "18-menu-espanol", "Menu in Spanish");

  // 7. Agent Console approve flow (fake Supabase owner account; super_admin only)
  page = await newPage();
  await page.request.post(`${BASE}/__reset`);
  await page.goto(`${BASE}/console/`);
  await page.locator("#signin").getByLabel("Email").fill("owner@local.test");
  await page.locator("#signin").getByLabel("Password").fill("local-password-1");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByRole("heading", { name: "Chat with an agent" }).waitFor();
  await page.getByLabel("Message").fill("Add an iced guava latte, $6.25, 210 calories");
  await page.getByRole("button", { name: "Send" }).click();
  const card = page.locator("#chat-log .proposal").last();
  await card.getByText("Waiting for approval.").waitFor();
  const bottomOf = (el) => window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 24);
  await card.evaluate(bottomOf);
  await shot(page, "19-console-proposal", "Agent Console: an agent's proposal waiting for the owner's approval");
  await card.getByRole("button", { name: "Approve and publish" }).click();
  await card.getByText("Approved and committed").waitFor();
  await card.evaluate(bottomOf);
  await shot(page, "20-console-approved", "Agent Console: approved by the owner and committed (fake GitHub locally)");
} finally {
  await browser.close();
  server.kill();
}
console.log(shots.join("\n"));
