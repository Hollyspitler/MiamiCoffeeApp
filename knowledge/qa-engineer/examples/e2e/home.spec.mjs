// End-to-end tests for the menu on phone viewports (iPhone 13 and Pixel 7 sizes).
// Mocks /api/availability with page.route (Playwright "Mock APIs"), checks prices, FDA calorie
// formats, allergens in words, sold-out, the fallback when the Function fails, filters, the
// language switch and `lang`, and runs axe for WCAG A/AA (Playwright "Accessibility testing").
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const availability = (items) => (route) => route.fulfill({ json: { date: "2026-12-09", items } });
const card = (page, id) => page.locator(`li[data-id="${id}"]`);

test("item cards show sizes, prices, FDA calorie formats and allergens in words", async ({ page }) => {
  await page.route("**/api/availability", availability({}));
  await page.goto("/");
  await expect(page.locator("#menu-list li")).toHaveCount(4);
  await expect(card(page, "lavender-latte")).toContainText("12 oz $5.75 · 16 oz $6.50 · 210/270 Cal (est.)");
  await expect(card(page, "cold-brew")).toContainText("60-120 Cal (est.)");
  await expect(card(page, "guava-pastelito")).toContainText("Contains: wheat, milk, eggs. May contain: tree nuts, sesame.");
  await expect(page.locator("#tax")).toHaveText("Prices don't include sales tax (7% in Miami-Dade).");
});

test("sold out today comes from /api/availability, as text", async ({ page }) => {
  await page.route("**/api/availability", availability({ "cold-brew": { soldOut: true }, "guava-pastelito": { soldOut: false } }));
  await page.goto("/");
  await expect(page.locator("body[data-ready=true]")).toHaveCount(1);
  await expect(card(page, "cold-brew")).toContainText("Sold out today");
  await expect(card(page, "guava-pastelito")).not.toContainText("Sold out today");
});

test("if the availability Function fails, the menu still shows with menu.json status and no error", async ({ page }) => {
  await page.route("**/api/availability", (route) => route.fulfill({ status: 500, body: "boom" }));
  await page.goto("/");
  await expect(page.locator("body[data-ready=true]")).toHaveCount(1);
  await expect(card(page, "guava-pastelito")).toContainText("Sold out today");
  await expect(page.getByText(/error|500/i)).toHaveCount(0);
});

test("'dairy-free drinks under 200 calories' filters to the right items", async ({ page }) => {
  await page.route("**/api/availability", (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Dairy-free").check();
  await page.getByLabel("Under 200 Cal").check();
  await expect(page.locator("#menu-list li")).toHaveCount(1);
  await expect(card(page, "cold-brew")).toBeVisible();
  await expect(page.locator("#count")).toHaveText("1 item");
});

test("Spanish switch translates the card and sets <html lang>", async ({ page }) => {
  await page.route("**/api/availability", availability({}));
  await page.goto("/");
  await page.getByRole("button", { name: "Español" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(card(page, "guava-pastelito")).toContainText("Contiene: trigo, leche, huevo. Puede contener: frutos secos, ajonjolí.");
  await expect(page.locator("#tax")).toContainText("7% en Miami-Dade");
});

test("has no WCAG A/AA violations axe can detect (EN and ES)", async ({ page }) => {
  await page.route("**/api/availability", availability({ "cold-brew": { soldOut: true } }));
  await page.goto("/");
  await expect(page.locator("body[data-ready=true]")).toHaveCount(1);
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Español" }).click();
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
});

test("axe really catches problems (guard against a silently broken scan)", async ({ page }) => {
  await page.route("**/api/availability", (route) => route.abort());
  await page.goto("/");
  await page.evaluate(() => {
    const b = document.createElement("button");           // icon button with no accessible name
    b.innerHTML = "<svg width='20' height='20'></svg>";
    document.querySelector("main").append(b);
  });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toContain("button-name");
});
