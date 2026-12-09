// Example 1: end-to-end tests for the home page on phone viewports.
// Mocks /api/weather with page.route (Playwright "Mock APIs"), checks the fallback, offline behaviour
// of the fetch, and runs axe for WCAG A/AA (Playwright "Accessibility testing").
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("shows a hot pick when the weather API says it's stormy", async ({ page }) => {
  await page.route("**/api/weather", (route) =>
    route.fulfill({ json: { pick: { style: "hot", drink: "Cortadito", reason: "Stormy out — a warm cortadito, por favor." } } }));
  await page.goto("/");
  await expect(page.locator("#pick-style")).toHaveText("Hot: Cortadito");
  await expect(page.locator("#pick-reason")).toContainText("Stormy");
});

test("falls back to a default pick with no error when the weather API fails", async ({ page }) => {
  await page.route("**/api/weather", (route) => route.fulfill({ status: 500, body: "boom" }));
  await page.goto("/");
  await expect(page.locator("#pick-style")).toHaveText("Iced: Iced latte");
  await expect(page.locator("#pick-reason")).toHaveText("Today's pick");
  await expect(page.getByText(/error|500/i)).toHaveCount(0);
});

test("menu renders prices with two decimals", async ({ page }) => {
  await page.route("**/api/weather", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("#menu-list li")).toHaveCount(3);
  await expect(page.locator("#menu-list")).toContainText("Guava pastelito — $2.50");
});

test("has no WCAG A/AA violations axe can detect", async ({ page }) => {
  await page.route("**/api/weather", (route) => route.fulfill({ json: { pick: { style: "iced", drink: "Cold brew", reason: "Hot day" } } }));
  await page.goto("/");
  await expect(page.locator("#pick-style")).toHaveText("Iced: Cold brew");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
});

test("axe really catches problems (guard against a silently broken scan)", async ({ page }) => {
  await page.route("**/api/weather", (route) => route.abort());
  await page.goto("/");
  await page.evaluate(() => {
    const b = document.createElement("button");           // icon button with no accessible name
    b.innerHTML = "<svg width='20' height='20'></svg>";
    document.querySelector("main").append(b);
  });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toContain("button-name");
});
