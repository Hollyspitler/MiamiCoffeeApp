// Design-sample screenshots: the real site (local server, fake services) with each design-samples/<n>/theme.css
// loaded after public/styles.css and that direction's placeholder art. Nothing here changes the live site.
// Run: npm run build && node scripts/design-samples.mjs   (PW_CHROMIUM=/path/to/chrome if needed)
import { chromium, devices } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const dir = `${root}design-samples`, out = `${dir}/screenshots`;
const PORT = 4191, BASE = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ["scripts/serve.mjs"], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 200)); }
const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const themes = readdirSync(dir).filter((d) => /^\d-/.test(d)).sort();
const baseCss = readFileSync(`${root}public/styles.css`, "utf8");

try {
  for (const theme of themes) {
    const ctx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 2, timezoneId: "America/New_York", locale: "en-US", serviceWorkers: "block", colorScheme: "light" });
    await ctx.route("**/styles.css", (r) => r.fulfill({ contentType: "text/css", body: `${baseCss}\n/* sample */\n${readFileSync(`${dir}/${theme}/theme.css`, "utf8")}` }));
    await ctx.route(/\/images\/placeholders\/(hero|item|story)\.svg$/, (r) => {
      const name = new URL(r.request().url()).pathname.split("/").pop();
      r.fulfill({ contentType: "image/svg+xml", body: readFileSync(`${dir}/${theme}/${name}`, "utf8") });
    });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date("2026-12-10T14:30:00Z")); // Thursday 9:30 a.m. in Miami
    await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
    const snap = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${theme}-${name}.png` }); };
    await page.goto(`${BASE}/`); await page.locator("#view-home .hero-title").waitFor();
    await snap("a-home");
    await page.locator("#view-home .special").first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 150));
    await snap("b-special");
    await page.evaluate(() => localStorage.setItem("allergySafe", JSON.stringify({ on: true, avoid: ["milk", "tree-nuts"] })));
    await page.goto(`${BASE}/#menu`); await page.reload(); await page.locator("article.card").first().waitFor();
    await snap("c-menu-allergy");
    await ctx.close();
    console.log(`ok ${theme}`);
  }
} finally { await browser.close(); server.kill(); }
