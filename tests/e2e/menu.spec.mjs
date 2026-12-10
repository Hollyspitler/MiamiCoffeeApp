// Customer menu: browse, item sheet, search, language, offline, update prompt, accessibility.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { itemState } from "../../public/js/menu-core.js";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const axe = (page) => new AxeBuilder({ page }).withTags(AXE_TAGS);

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  test.info().errors_ = errors;
});
test.afterEach(async () => {
  expect(test.info().errors_ ?? [], "no console errors").toEqual([]);
});

test("browse the menu: prices, calories, allergens", async ({ page }) => {
  await page.goto("/#menu");
  const card = page.locator("#cat-espresso article.card", { has: page.getByRole("heading", { name: "Cortadito" }) });
  await expect(card).toContainText("$3.75");
  await expect(card).toContainText("Cal");
  await expect(card).toContainText("Contains: milk.");
  await expect(page.locator("#view-menu .tax-line")).toHaveText("Prices don't include sales tax (7% in Miami-Dade).");
  await expect(page.locator("#cat-espresso").getByRole("heading", { name: "Oat milk lavender latte" })).toBeVisible();
  await expect(page.locator("#cat-cold article.card", { has: page.getByRole("heading", { name: "Cuban cold brew" }) })).toContainText("60-120 Cal (est.)");
});

test("item sheet: oat milk changes price, calories and allergens", async ({ page }) => {
  await page.goto("/#menu");
  await page.locator("#cat-espresso").getByRole("button", { name: "Options & details: Café con leche" }).click();
  const sheet = page.locator("dialog#item-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet).not.toContainText("null");
  await sheet.getByText("16 oz · $5.50").click();
  await expect(sheet.locator(".build-summary")).toHaveText("Your build: $5.50 · ≈ 270 Cal · 192 mg caffeine");
  await expect(sheet.locator(".nutrition summary")).toContainText("16 oz");
  await sheet.getByText(/^Oat milk/).click();
  await expect(sheet.locator(".build-summary")).toHaveText("Your build: $6.25 · ≈ 285 Cal · 192 mg caffeine");
  await expect(sheet).toContainText("No major allergens in the recipe.");
  await sheet.getByText(/^Almond milk/).click();
  await expect(sheet).toContainText("Contains: tree nuts.");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

test("home is the first page; the menu is one tap away", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#view-home").getByRole("heading", { level: 3, name: "Coffee with Miami soul." })).toBeVisible();
  await expect(page.locator("#view-menu")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Menu" }).click();
  await expect(page.locator("article.card").first()).toBeVisible();
  await page.goto("/#food");
  await expect(page.locator("#view-menu")).toBeVisible();
});

test("home: today's special shows the owner's weekly pick from menu.json with its note, and opens its details", async ({ page }) => {
  const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(new Date()).toLowerCase().slice(0, 3);
  const sp = menu.dailySpecials[day];
  const item = menu.items.find((it) => it.id === sp.itemId);
  test.skip(itemState(item) !== "available", "today's weekly pick isn't available today");
  await page.goto("/");
  const special = page.locator("#view-home article.special");
  await expect(special.locator(".special-name")).toHaveText(item.name.en);
  await expect(special).toContainText(sp.note.en);
  await special.getByRole("button", { name: `See details: ${item.name.en}` }).click();
  await expect(page.locator("#item-sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Language").selectOption("es");
  await expect(special).toContainText(sp.note.es);
});

test("visit: holiday closures listed", async ({ page }) => {
  await page.goto("/#visit");
  await expect(page.locator("#view-visit")).toContainText("Closed on Thanksgiving, Christmas Eve, Christmas Day and Easter Sunday.");
});

test("home: promise, Menu / Order ahead / Directions, open-now label, today's special and story teaser, in three languages", async ({ page }) => {
  await page.goto("/#menu");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Home" }).click();
  const home = page.locator("#view-home");
  await expect(home).toContainText("Strong cafecito, fresh food");
  await expect(home.getByRole("link", { name: "See the menu" })).toBeVisible();
  await expect(home).toContainText("Order ahead · coming soon"); // [ORDER LINK] placeholder
  await expect(home.getByRole("link", { name: "Directions" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=777%20Glades%20Road/); // FAU stand-in address
  await expect(home.locator(".open-label")).toContainText(/Open now · until (9:00 p\.m\.|midnight)|Closed · opens/);
  await expect(home.getByRole("heading", { level: 3, name: "Today's special" })).toBeVisible();
  await expect(home.getByRole("heading", { level: 3, name: "Our story" })).toBeVisible();
  await page.getByLabel("Language").selectOption("es");
  await expect(home.getByRole("heading", { level: 3, name: "Café con alma de Miami." })).toBeVisible();
  await page.getByLabel("Idioma").selectOption("ht");
  await expect(page.locator("html")).toHaveAttribute("lang", "ht");
  await expect(home.getByRole("heading", { level: 3, name: "Kafe ak nanm Miami." })).toBeVisible();
  await home.getByRole("link", { name: "Gade meni an" }).click();
  await expect(page.locator("#view-menu")).toBeVisible();
  await expect(page.locator("#view-home")).toBeHidden();
});

test("unknown pages show a friendly bilingual 404 that links back to the menu", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res.status()).toBe(404);
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: /Back to the menu/ }).click();
  await expect(page.locator("#view-home")).toBeVisible();
  const { violations } = await axe(page).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  test.info().errors_.length = 0; // the browser logs the 404 status itself; that is the point of this test
});

test("search: plain language in English and Spanish", async ({ page }) => {
  await page.goto("/#search");
  await page.fill("#q", "dairy-free drinks under 200 calories");
  await expect(page.locator("#result-count")).toHaveText(/^\d+ items$/);
  await expect(page.locator("#results")).toContainText("Cafecito");
  await expect(page.locator("#results")).toContainText("Cuban cold brew");
  await expect(page.locator("#results")).toContainText("Bubbly refresher");
  const english = await page.locator("#result-count").textContent();
  await page.fill("#q", "bebidas sin lácteos menos de 200 calorías");
  await expect(page.locator("#result-count")).toHaveText(english);
});

test("filters: chips narrow results and the summary counts them", async ({ page }) => {
  await page.goto("/#search");
  await page.locator("#filters-summary").click();
  await page.getByRole("button", { name: /^Vegan$/ }).click();
  await expect(page.locator("#filters-summary")).toContainText("1");
  await expect(page.locator("#results article").first()).toBeVisible();
  const names = await page.locator("#results article h3").allTextContents();
  for (const n of ["Cafecito", "Oat milk lavender latte", "Cuban cold brew", "Vegan banana bread", "Avocado toast", "Overnight oats", "Tropical fruit cup", "Green tea", "Hash browns", "Mango smoothie", "Fresh orange juice"]) expect(names).toContain(n);
  expect(names).not.toContain("Cortadito"); // has milk, no vegan tag
});

test("Spanish: the language picker switches text and <html lang>, and it is remembered", async ({ page }) => {
  await page.goto("/#menu");
  await page.getByLabel("Language").selectOption("es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("#view-menu .tax-line").filter({ hasText: "Los precios no incluyen el impuesto de ventas" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("offline: the saved menu loads with offline and availability notices", async ({ page, context }) => {
  await page.goto("/#menu");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect(page.locator("article.card").first()).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#cat-espresso article.card", { has: page.getByRole("heading", { name: "Cortadito" }) })).toBeVisible();
  await expect(page.locator("#banners")).toContainText("You're offline");
  await expect(page.locator("#banners")).toContainText("Availability may be out of date.");
  await context.setOffline(false);
  test.info().errors_.length = 0; // failed network requests while offline are expected
});

test("update: a new version shows the refresh prompt", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone", "one project is enough; it edits the served sw.js");
  const path = new URL("../../public/sw.js", import.meta.url);
  const original = readFileSync(path, "utf8");
  try {
    await page.goto("/#menu");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    writeFileSync(path, original.replace(/const CACHE = "([^"]+)"/, 'const CACHE = "$1-next"'));
    await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
    const prompt = page.getByRole("button", { name: "Menu updated — tap to refresh" });
    await expect(prompt).toBeVisible();
    await Promise.all([page.waitForEvent("load"), prompt.click()]);
    await expect(prompt).toBeHidden();
  } finally {
    writeFileSync(path, original);
  }
});

for (const view of ["home", "menu", "search", "info", "ask", "visit", "story", "catering", "club", "allergy-card", "owners", "more"]) {
  test(`accessibility: ${view} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(`/#${view}`);
    await expect(page.locator(`#view-${view}`)).toBeVisible();
    if (view === "menu") await expect(page.locator("article.card").first()).toBeVisible();
    const { violations } = await axe(page).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  });
}

test("accessibility: the item sheet and Spanish view pass too", async ({ page }) => {
  await page.goto("/#menu");
  await page.locator("#cat-espresso").getByRole("button", { name: "Options & details: Cortadito" }).click();
  expect((await axe(page).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByLabel("Language").selectOption("es");
  expect((await axe(page).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test("accessibility check really runs (an injected violation is caught)", async ({ page }) => {
  await page.goto("/#menu");
  await page.evaluate(() => { const b = document.createElement("button"); document.querySelector("main").append(b); });
  const { violations } = await axe(page).analyze();
  expect(violations.map((v) => v.id)).toContain("button-name");
});
