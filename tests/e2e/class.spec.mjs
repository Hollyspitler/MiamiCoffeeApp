// Class demo and growth pages: allergy ticket, staff quiz, menu health score, table tents, class hub + live poll, presenter screen,
// owner tools demo. Local server only (fake Square; in-memory poll). The demo must never reach the agents API, GitHub or Supabase.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { hasForbiddenClaim } from "../../public/js/menu-core.js";

const axe = (page) => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]);
const BAD = /\/api\/agents|api\.github\.com|supabase\.co|\/__supabase/;

test.beforeEach(async ({ page }) => {
  const errors = [], bad = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (503|404|409)|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  page.on("request", (r) => { if (BAD.test(r.url())) bad.push(r.url()); });
  test.info().errors_ = errors; test.info().bad_ = bad;
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
});
test.afterEach(async () => {
  expect(test.info().errors_ ?? [], "no console errors").toEqual([]);
  expect(test.info().bad_ ?? [], "the demo never calls agents, GitHub or Supabase").toEqual([]);
});

test("allergy ticket: made from Allergy Safe Mode, code decodes for staff, 3 languages, printable", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("allergySafe", JSON.stringify({ on: true, avoid: ["milk", "sesame", "cinnamon"] })));
  await page.goto("/#ticket");
  const code = await page.locator("#ticket-code").textContent();
  expect(code).toMatch(/^[0-9A-Z]{5}$/);
  await expect(page.locator("#ticket-qr svg.qr")).toBeVisible();
  for (const lg of ["en", "es", "ht"]) await expect(page.locator(`.ticket-lang[lang=${lg}]`)).toContainText(/milk|leche|lèt/);
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  // The barista opens the code.
  await page.evaluate(() => localStorage.removeItem("allergySafe"));
  await page.goto(`/#ticket/${code}`);
  await expect(page.locator(".ticket-lang[lang=en]")).toContainText("milk, sesame, cinnamon");
  await expect(page.locator(".ticket-card")).not.toContainText(/\bsafe\b|allergen-free|-free/i);
  await page.goto("/#ticket/UUUUU");
  await expect(page.getByRole("alert")).toBeVisible();
});

test("ticket with nothing saved asks to pick allergens first", async ({ page }) => {
  await page.goto("/#ticket");
  await expect(page.getByRole("button", { name: /Choose what I avoid/ })).toBeVisible();
});

test("#allergy deep link opens the allergen picker", async ({ page }) => {
  await page.goto("/#allergy");
  await expect(page.locator("#allergy-picker")).toBeVisible();
});

test("staff checklist and quiz: scores stay on the device", async ({ page }) => {
  const requests = [];
  page.on("request", (r) => { if (r.method() !== "GET") requests.push(r.url()); });
  await page.goto("/#staff");
  await page.locator(".checklist input").first().check();
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.getByRole("alert")).toContainText("Answer every question");
  for (let i = 0; i < 5; i++) await page.locator(`input[name=q${i}][value="1"]`).check();
  await page.getByRole("button", { name: "Check my answers" }).click();
  await expect(page.locator(".quiz-score")).toContainText(/\d of 5/);
  expect(await page.evaluate(() => localStorage.getItem("staffQuizBest"))).not.toBeNull();
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  await page.reload();
  await expect(page.locator(".checklist input").first()).toBeChecked();
  expect(requests, "nothing is posted").toEqual([]);
});

test("menu health score: samples, tips, on-device only", async ({ page }) => {
  const posts = [];
  page.on("request", (r) => { if (r.method() !== "GET") posts.push(r.url()); });
  await page.goto("/#health");
  await page.getByRole("button", { name: "Get my score" }).click();
  await expect(page.getByRole("alert")).toContainText("at least one");
  await page.getByRole("button", { name: "Sample: needs work" }).click();
  const weak = Number(await page.locator("#health-score").textContent());
  await page.getByRole("button", { name: "Sample: well labeled" }).click();
  const good = Number(await page.locator("#health-score").textContent());
  expect(good).toBeGreaterThan(weak + 40);
  await page.getByRole("button", { name: /first 10 items/ }).click();
  expect(Number(await page.locator("#health-score").textContent())).toBeGreaterThan(30);
  await expect(page.locator(".tips li").first()).toBeVisible();
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  expect(posts).toEqual([]);
});

test("table tents and allergy card render QR codes and address", async ({ page }) => {
  await page.goto("/#tent");
  await expect(page.locator(".print-card svg.qr")).toHaveCount(3);
  await expect(page.locator(".print-sheet")).toContainText("777 Glades Road");
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".tabbar")).toBeHidden();
  await expect(page.locator(".print-sheet")).toBeVisible();
});

test("class hub: vote once, see live results; the presenter screen shows the QR and updates; reset needs the code", async ({ page, browser }) => {
  await page.request.post("/api/poll", { data: { reset: true, code: "class-demo" }, headers: { origin: `http://localhost:${process.env.E2E_PORT ?? 4174}` } });
  await page.goto("/#class");
  await expect(page.getByRole("heading", { name: "Which new drink should we launch?" })).toBeVisible();
  await page.getByRole("button", { name: /Vote: Mamey/ }).click();
  await expect(page.locator("#vote-msg")).toContainText(/Thanks|already voted/);
  await expect(page.locator(".poll-bars")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0)); // axe's target-size check mis-reads the sticky bar over scrolled content
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  // A second visit from the same device shows results, not buttons.
  await page.reload();
  await expect(page.getByRole("button", { name: /^Vote/ })).toHaveCount(0);
  // Presenter screen on a second page.
  const p2 = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await p2.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
  await p2.goto("/#present");
  await expect(p2.locator(".qr-big svg.qr")).toBeVisible();
  await expect(p2.locator("#present-url")).toContainText("/#class");
  await expect(p2.locator("#present-results")).toContainText(/1 vote/);
  expect(await axe(p2).analyze().then((r) => r.violations)).toEqual([]);
  // A different device votes; the presenter screen updates on its own.
  const ctx3 = await browser.newContext();
  const p3 = await ctx3.newPage();
  await p3.goto("/#class");
  await p3.getByRole("button", { name: /Vote: Guava/ }).click();
  await expect(p2.locator("#present-results")).toContainText(/2 votes/, { timeout: 10000 });
  // Reset: wrong code refused, right code (local server: class-demo) works.
  await p2.locator("summary", { hasText: "new round" }).click();
  await p2.locator("#present-code").fill("nope");
  await p2.getByRole("button", { name: "Reset the poll" }).click();
  await expect(p2.locator("#present-msg")).toContainText("did not work");
  await p2.locator("#present-code").fill("class-demo");
  await p2.getByRole("button", { name: "Reset the poll" }).click();
  await expect(p2.locator("#present-results")).toContainText(/0 votes/);
});

test("poll falls back gracefully when offline", async ({ page }) => {
  await page.route("**/api/poll", (r) => r.abort());
  await page.goto("/#class");
  await expect(page.locator("#vote-msg")).toContainText("needs a connection");
  await page.goto("/#present");
  await expect(page.locator("#present-msg")).toContainText("Cannot reach the poll");
});

test("owner tools demo: supplier label re-check, Square sync, photo import, weekly, audit, insights off by default", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/#tools");
  await expect(page.locator("#tool-week")).toContainText("not yet reviewed");
  await expect(page.locator("#insights-optin")).not.toBeChecked();
  await expect(page.locator("#tool-insights")).toContainText("Nothing is counted or sent");
  // Supplier label
  await page.locator("#label-product").selectOption("oat-milk");
  await page.getByRole("button", { name: "Check this label" }).click();
  await expect(page.locator("#tool-label .alert")).toContainText(/Re-check needed: Oat milk changed/);
  await expect(page.locator("#tool-week")).toContainText("1 supplier re-check alert");
  await page.locator("#tool-label").getByRole("button", { name: "Approve (demo only)" }).click();
  await expect(page.locator("#tool-label .status")).toContainText("Approved in the demo sandbox");
  // The audit report now lists the change.
  await page.getByRole("button", { name: "Load the report" }).click();
  await expect(page.locator("#audit-out table")).toContainText("soybeans");
  // Square (sample catalog) and photo import
  await page.getByRole("button", { name: "Sync from a sample Square catalog" }).click();
  await expect(page.locator("#tool-square")).toContainText("Pistachio Cronut");
  await page.getByRole("button", { name: "Make draft items" }).click();
  await expect(page.locator("#tool-import")).toContainText("Oat milk latte");
  await expect(page.locator("#tool-import img.sample-photo")).toBeVisible();
  // Weekly: tick one, one proposal
  await page.locator("#tool-week fieldset input").first().check();
  await page.getByRole("button", { name: "Make one proposal" }).click();
  await expect(page.locator("#tool-week")).toContainText("owner reviewed allergens");
  // Insights opt-in shows demo numbers only
  await page.locator("#insights-optin").check();
  await expect(page.locator("#tool-insights")).toContainText("Demo numbers, not real customers");
  expect(await axe(page).analyze().then((r) => r.violations)).toEqual([]);
  await page.getByRole("button", { name: "Reset the demo" }).click();
});

test("new copy has no forbidden claims in en, es and ht", async ({ page }) => {
  for (const lang of ["en", "es", "ht"]) {
    for (const route of ["class", "staff", "health", "tent", "present"]) {
      await page.goto(`/?lang=${lang}#${route}`);
      await page.waitForSelector("#extra-body > *");
      const text = (await page.locator("#view-extra").innerText()).replaceAll("Allergy Safe Mode", "");
      expect(hasForbiddenClaim(text), `${lang} #${route}`).toBe(false);
    }
  }
});
