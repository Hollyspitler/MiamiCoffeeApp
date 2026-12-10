// Agent Console against the local fakes (scripts/serve.mjs), including a fake Supabase project:
// sign-up with email confirmation, log in/out, forgot/reset, Continue with Google (PKCE), "no access"
// for regular accounts, and only super_admin can chat, propose and approve.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const OWNER = "owner@local.test", STAFF = "staff@local.test", PASSWORD = "local-password-1";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const a11y = async (page) => expect((await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map((v) => v.id)).toEqual([]);

// Each test starts from fresh fakes (local server only).
test.beforeEach(async ({ request }) => { await request.post("/__reset"); });

async function logIn(page, email = OWNER, password = PASSWORD) {
  await page.goto("/console/");
  const form = page.locator("#signin");
  await form.getByLabel("Email").fill(email);
  await form.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}
async function logInAdmin(page) {
  await logIn(page);
  await expect(page.getByRole("heading", { name: "Chat with an agent" })).toBeVisible();
}
const mailLink = async (request, to, kind) => (await (await request.get(`/__mail?to=${encodeURIComponent(to)}&kind=${kind}`)).json()).link;

async function proposeGuavaLatte(page) {
  await page.getByLabel("Message").fill("Add an iced guava latte, $6.25, 210 calories");
  await page.getByRole("button", { name: "Send" }).click();
  const card = page.locator("#chat-log .proposal").last();
  await expect(card).toContainText("+ Iced guava latte $6.25");
  return card;
}

test("wrong password is refused kindly", async ({ page }) => {
  await logIn(page, OWNER, "not the password");
  await expect(page.locator("#signin-msg")).toHaveText("That email and password don't match. Check them, or reset your password.");
});

test("sign up → confirm by email → no access → owner promotes in SQL → console opens", async ({ page, request }) => {
  await page.goto("/console/");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.locator("#signup").getByLabel("Email").fill("new.barista@local.test");
  await page.locator("#signup").getByLabel("Password", { exact: true }).fill("a new password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#signup-msg")).toContainText("Check your email");
  await page.goto(await mailLink(request, "new.barista@local.test", "confirm"));
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
  await expect(page.locator("#noaccess")).toContainText("new.barista@local.test");
  await expect(page).toHaveURL(/\/console\/$/); // the one-time link is removed from the address bar
  await a11y(page);
  await request.post("/__role?email=new.barista@local.test&role=super_admin");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chat with an agent" })).toBeVisible();
});

test("forgot password → reset link → new password works, old one doesn't", async ({ page, request }) => {
  await page.goto("/console/");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.locator("#forgot").getByLabel("Email").fill(STAFF);
  await page.getByRole("button", { name: "Email me a reset link" }).click();
  await expect(page.locator("#forgot-msg")).toContainText("If that email has an account");
  await page.goto(await mailLink(request, STAFF, "recovery"));
  await page.getByLabel("New password", { exact: true }).fill("brand new pass 2");
  await page.getByLabel("Type it again").fill("brand new pass 2");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible(); // staff@ is a regular user
  await page.getByRole("button", { name: "Log out" }).click();
  await logIn(page, STAFF, PASSWORD);
  await expect(page.locator("#signin-msg")).toContainText("don't match");
  await logIn(page, STAFF, "brand new pass 2");
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
});

test("Continue with Google signs in with PKCE; a Google account is a regular user until promoted", async ({ page, request }) => {
  await page.goto("/console/");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
  await expect(page).toHaveURL(/\/console\/$/);
  await request.post("/__role?email=google.owner@example.test&role=super_admin");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Chat with an agent" })).toBeVisible();
});

test("a regular account never sees console data, even by calling the API itself", async ({ page }) => {
  await logIn(page, STAFF);
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
  await expect(page.locator("#app")).toBeHidden();
  const status = await page.evaluate(async () => {
    const key = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"));
    const token = JSON.parse(localStorage.getItem(key)).access_token;
    return (await fetch("/api/agents", { headers: { Authorization: `Bearer ${token}` } })).status;
  });
  expect(status).toBe(403);
});

test("super_admin: chat makes a proposal and Approve publishes it", async ({ page }) => {
  await logInAdmin(page);
  await expect(page.locator("#who")).toHaveText(`${OWNER} · Admin`);
  const card = await proposeGuavaLatte(page);
  await expect(card).toContainText("Waiting for approval.");
  await card.getByRole("button", { name: "Approve and publish" }).click();
  await expect(card).toContainText("Approved and committed");
});

test("super_admin: asking for a code change gets a plain no, and no proposal", async ({ page }) => {
  await logInAdmin(page);
  await page.getByLabel("Message").fill("Change the CSS so the buttons are red");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#chat-log")).toContainText("Code changes go through Claude Code with review.");
  await expect(page.locator("#chat-log .proposal")).toHaveCount(0);
});

test("today: set today's special and customers see it on Home; clearing goes back to the weekly pick", async ({ page, browser }) => {
  await logInAdmin(page);
  await page.getByRole("button", { name: "Today" }).click();
  await page.getByLabel("Special item").selectOption("cafecito");
  await page.getByLabel("Note in English (optional)").fill("Two for one before 8 a.m.");
  await page.getByLabel("Note in Spanish (optional)").fill("Dos por uno antes de las 8 a.m.");
  await page.getByRole("button", { name: "Set today's special" }).click();
  await expect(page.locator("#special-msg")).toContainText("Today's special is set");
  await expect(page.locator("#special-current")).toContainText("Today: Cafecito (your pick).");
  const customer = await browser.newPage();
  await customer.goto("/");
  await expect(customer.locator("#view-home article.special")).toContainText("Two for one before 8 a.m.");
  await expect(customer.locator("#view-home article.special .special-name")).toHaveText("Cafecito");
  await page.getByRole("button", { name: "Use the weekly special" }).click();
  await expect(page.locator("#special-msg")).toHaveText("Back to the weekly special.");
  await customer.reload();
  await expect(customer.locator("#view-home article.special")).not.toContainText("Two for one");
  await customer.close();
});

test("today: mark an item sold out and the menu shows it", async ({ page, browser }) => {
  await logInAdmin(page);
  await page.getByRole("button", { name: "Today" }).click();
  const toggle = page.getByRole("button", { name: "Guava & cheese pastelito: sold out today" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  const customer = await browser.newPage();
  await customer.goto("/#menu");
  await expect(customer.locator("#cat-pastries article.card", { has: customer.getByRole("heading", { name: "Guava & cheese pastelito" }) })).toContainText("Sold out today");
  await customer.close();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test("log out clears the session; a demoted admin is locked out on the next request", async ({ page, request }) => {
  await logInAdmin(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith("-auth-token")))).toEqual([]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await logInAdmin(page);
  await request.post(`/__role?email=${OWNER}&role=user`);
  await page.getByRole("button", { name: "Agents" }).click();
  await page.getByRole("button", { name: /^Proposals/ }).click();
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
});

test("Supabase down: the console says sign-in is unavailable, and the customer menu still works", async ({ page, request }) => {
  await request.post("/__supabase/__down?on=1");
  await logIn(page);
  await expect(page.locator("#signin-msg")).toHaveText("Sign-in is unavailable right now. Try again in a minute.");
  await page.goto("/#menu");
  await expect(page.locator("article.card").first()).toBeVisible();
  await request.post("/__supabase/__down?on=0");
});

test("nothing from Supabase or the console API is cached by the service worker", async ({ page }) => {
  await page.goto("/#menu");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await logInAdmin(page);
  await page.getByRole("button", { name: /^Proposals/ }).click();
  const urls = await page.evaluate(async () => {
    const out = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(r.url);
    return out;
  });
  expect(urls.filter((u) => /\/api\/(?!availability)|__supabase|supabase\.co|\/console\/|\/vendor\//.test(u))).toEqual([]);
});

test("console screens pass the accessibility scan", async ({ page }) => {
  await page.goto("/console/");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await a11y(page);
  await page.getByRole("button", { name: "Create an account" }).click();
  await a11y(page);
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await a11y(page);
  await logInAdmin(page);
  await a11y(page);
});

test("Owner tools (live): Square sync and a supplier label only make proposals; Approve stays in Proposals", async ({ page }) => {
  await logInAdmin(page);
  await page.getByRole("button", { name: "Owner tools" }).click();
  await expect(page.locator("#tool-square")).toBeVisible();
  await page.getByRole("button", { name: /Sync from Square/ }).click();
  await expect(page.locator("#tool-square .status")).toContainText("Proposal made");
  await expect(page.locator("#tool-square")).toContainText("Pistachio Cronut");
  await page.locator("#label-product").fill("Oat milk");
  await page.locator("#label-text").fill("Contains: soy. May contain tree nuts.");
  await page.getByRole("button", { name: "Check this label" }).click();
  await expect(page.locator("#tool-label .alert")).toContainText("Re-check");
  await page.getByRole("button", { name: /^Proposals/ }).click();
  await expect(page.locator("#proposal-list .proposal")).toHaveCount(2);
  await expect(page.locator("#proposal-list")).toContainText("Square");
  await a11y(page);
});
