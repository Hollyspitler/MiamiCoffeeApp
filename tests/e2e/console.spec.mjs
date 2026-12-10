// Agent Console against the local fakes: staff proposes, only the owner (with the passphrase) approves.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const STAFF = "local-staff-password";
const OWNER = "local owner passphrase";

// Each test starts from a fresh fake repo and empty stores (local server only).
test.beforeEach(async ({ request }) => { await request.post("/__reset"); });

async function signIn(page, name, password) {
  await page.goto("/console/");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Staff password or owner passphrase").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Chat with an agent" })).toBeVisible();
}

async function proposeGuavaLatte(page) {
  await page.getByLabel("Message").fill("Add an iced guava latte, $6.25, 210 calories");
  await page.getByRole("button", { name: "Send" }).click();
  const card = page.locator("#chat-log .proposal").last();
  await expect(card).toContainText("+ Iced guava latte $6.25");
  return card;
}

test("wrong password is refused kindly", async ({ page }) => {
  await page.goto("/console/");
  await page.getByLabel("Your name").fill("Ana");
  await page.getByLabel("Staff password or owner passphrase").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("That password didn't work.");
});

test("staff: chat makes a proposal that waits for the owner", async ({ page }) => {
  await signIn(page, "Ana", STAFF);
  const card = await proposeGuavaLatte(page);
  await expect(card).toContainText("Waiting for owner approval.");
  await expect(card.getByLabel("Owner passphrase")).toHaveCount(0);
  await page.getByRole("button", { name: /^Proposals/ }).click();
  await expect(page.locator("#proposal-list")).toContainText("Waiting for owner approval.");
  await expect(page.locator("#proposal-list").getByRole("button", { name: "Approve and publish" })).toHaveCount(0);
});

test("staff: asking for a code change gets a plain no, and no proposal", async ({ page }) => {
  await signIn(page, "Ana", STAFF);
  await page.getByLabel("Message").fill("Change the CSS so the buttons are red");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#chat-log")).toContainText("Code changes go through Claude Code with review.");
  await expect(page.locator("#chat-log .proposal")).toHaveCount(0);
});

test("owner: wrong passphrase is refused, right one publishes", async ({ page }) => {
  await signIn(page, "Marta", OWNER);
  const card = await proposeGuavaLatte(page);
  await card.getByLabel("Owner passphrase").fill("wrong words here");
  await card.getByRole("button", { name: "Approve and publish" }).click();
  await expect(card).toContainText("That passphrase didn't work.");
  await card.getByLabel("Owner passphrase").fill(OWNER);
  await card.getByRole("button", { name: "Approve and publish" }).click();
  await expect(card).toContainText("Approved and committed");
});

test("today: staff mark an item sold out and the menu shows it", async ({ page, browser }) => {
  await signIn(page, "Ana", STAFF);
  await page.getByRole("button", { name: "Today" }).click();
  const toggle = page.getByRole("button", { name: "Guava & cheese pastelito: sold out today" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const customer = await browser.newPage();
  await customer.goto("/");
  await expect(customer.locator("#cat-pastries article.card", { has: customer.getByRole("heading", { name: /guava/i }) })).toContainText("Sold out today");
  await customer.close();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("console passes the accessibility scan", async ({ page }) => {
  await page.goto("/console/");
  await expect(page.getByRole("heading", { name: "Staff sign-in" })).toBeVisible();
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => v.id)).toEqual([]);
  await signIn(page, "Ana", STAFF);
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => v.id)).toEqual([]);
});
