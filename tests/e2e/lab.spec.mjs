// Lab features: story link, Allergen Ripple, Mystery Cup (two phones + presenter), recall alerts, AI label reading (console), bigger menu.
import { test, expect } from "@playwright/test";
import { hasForbiddenClaim } from "../../public/js/menu-core.js";

const ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 4174}`;
const OWNER = "owner@local.test", STAFF = "staff@local.test", PASSWORD = "local-password-1";

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of (503|404|409|429)|ERR_FAILED/.test(m.text())) errors.push(m.text()); });
  test.info().errors_ = errors;
  await page.addInitScript(() => localStorage.setItem("iosHintDismissed", "1"));
});
test.afterEach(async () => { expect(test.info().errors_ ?? [], "no console errors").toEqual([]); });

const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("story: a visible link on Home, and the story has no seat, chair or counter wording", async ({ page }) => {
  await page.goto("/#home");
  const link = page.locator("#story-strip");
  await expect(link).toBeVisible();
  await expect(link).toContainText("Meet Abdur, Naomi & Holly");
  expect(await noSideScroll(page)).toBe(true);
  await link.click();
  await expect(page).toHaveURL(/#story$/);
  const story = page.locator("#view-story");
  await expect(story).toContainText("Abdur");
  for (const lang of ["en", "es", "ht"]) {
    const text = await page.evaluate(async (l) => (await (await fetch("/data/site.json")).json()).story[l] ? JSON.stringify((await (await fetch("/data/site.json")).json()).story[l]) : "", lang);
    expect(text.length).toBeGreaterThan(200);
    expect(text, `${lang} story`).not.toMatch(/\bseat\b|\bchair\b|\bcounter\b|asiento|silla|mostrador|chèz|kontwa|\bsit down\b/i);
  }
});

test("Allergen Ripple: pick a change, items light up, draft proposal, Approve changes the demo menu only, Reset undoes it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#demo");
  const ripple = page.locator("#demo-ripple");
  await expect(ripple).toBeVisible();
  await ripple.locator('[data-preset="oat"]').click();
  await page.locator("#ripple-run").click();
  await expect(page.locator("#ripple-summary")).toContainText(/items? affected/);
  await expect(ripple.locator("li.ripple-item").first()).toBeVisible();
  await expect(ripple.locator('li.ripple-item[data-where="option"]').first()).toBeVisible();
  await expect(ripple.locator("li.ripple-item[data-where=recipe]").first()).toBeVisible();
  await expect(ripple).toContainText(/May contain/i);
  await expect(page.locator("#ripple-ops")).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.locator("#ripple-approve").click();
  await expect(page.locator("#ripple-approved")).toBeVisible();
  await expect(page.locator("#ripple-effect")).toBeVisible();
  // The real menu file is untouched; only this tab's demo copy changed, and the banner says so.
  const real = await page.evaluate(async () => (await (await fetch("/data/menu.json")).json()).items.find((i) => i.id === "latte")?.mayContain ?? []);
  expect(real).not.toContain("tree-nuts");
  await expect(page.locator("#demo-banner").first()).toContainText(/Demo/);
  await page.locator("#ripple-reset").click();
  await expect(page.locator("#ripple-approved")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("mccDemoMenu"))).toBeNull();
});

test("Mystery Cup: two phones guess, the presenter reveals, answers stay hidden until then, counts are right", async ({ browser, request }) => {
  await request.post("/api/poll", { data: { reset: true, code: "class-demo" }, headers: { origin: ORIGIN } });
  const mk = async () => { const c = await browser.newContext({ baseURL: ORIGIN, viewport: { width: 390, height: 844 } }); await c.addInitScript(() => localStorage.setItem("iosHintDismissed", "1")); return { c, p: await c.newPage() }; };
  const presenter = await mk(), a = await mk(), b = await mk();
  await presenter.p.goto("/#present");
  await presenter.p.locator("#mystery-code").fill("class-demo");
  await presenter.p.locator("#mystery-start").click();
  await expect(presenter.p.locator("#mystery-stage")).toContainText(/Allergens hidden/);
  await a.p.goto("/#class"); await b.p.goto("/#class");
  await expect(a.p.locator("#mystery-form")).toBeVisible({ timeout: 12000 });
  // No answer anywhere on a phone before Reveal.
  await expect(a.p.locator("#mystery-result")).toHaveCount(0);
  const polled = await a.p.evaluate(async () => JSON.stringify(await (await fetch("/api/poll")).json()));
  expect(polled).not.toMatch(/"contains"|perAllergen|"result"/);
  // Phone A picks None; phone B ticks all nine.
  await a.p.locator("#mystery-none").check();
  await a.p.locator("#mystery-submit").click();
  await expect(a.p.locator("#mystery-sent")).toBeVisible();
  await expect(a.p.locator("#mystery-form")).toHaveCount(0);
  for (const box of await b.p.locator('#mystery-form input[type=checkbox]:not(#mystery-none)').all()) await box.check();
  await b.p.locator("#mystery-submit").click();
  await expect(b.p.locator("#mystery-sent")).toBeVisible();
  await expect(presenter.p.locator("#mystery-stage")).toContainText(/2 guesses in/, { timeout: 12000 });
  await presenter.p.locator("#mystery-reveal").click();
  await expect(presenter.p.locator("#mystery-answer")).toContainText(/Contains/);
  await expect(presenter.p.locator("#mystery-stage")).toContainText("0 of 2 guessed exactly right");
  await expect(presenter.p.locator("#mystery-counts")).toContainText("1 missed at least one allergen");
  await expect(presenter.p.locator("#mystery-counts")).toContainText("1 added one that is not in this cup");
  const text = await presenter.p.locator("#mystery-stage").innerText();
  expect(hasForbiddenClaim(text.replaceAll("Allergy Safe Mode", ""))).toBe(false);
  expect(text).toMatch(/confirm with staff/i);
  await expect(a.p.locator("#mystery-result")).toContainText(/missed/i, { timeout: 12000 });
  // A wrong presenter code cannot start or reveal.
  const bad = await request.post("/api/poll", { data: { mystery: "start", code: "nope" }, headers: { origin: ORIGIN } });
  expect(bad.status()).toBe(403);
  await request.post("/api/poll", { data: { reset: true, code: "class-demo" }, headers: { origin: ORIGIN } });
  for (const x of [presenter, a, b]) await x.c.close();
});

test("recall alert: a simulated recipe change on a saved item shows the banner on the phone", async ({ page }) => {
  await page.goto("/#demo");
  await page.locator("#recall-simulate").click();
  await expect(page.locator("#recall-demo-msg")).toContainText(/demo change/i);
  const banner = page.locator("#recall-banner");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(/A recipe changed: Chocolate chip cookie/);
  await expect(banner).toContainText("Check before you reorder.");
  expect(hasForbiddenClaim(await banner.innerText())).toBe(false);
  expect(await noSideScroll(page)).toBe(true);
  await page.locator("#recall-dismiss").click();
  await expect(banner).toHaveCount(0);
});

test("recall alert: saving an item on the Menu works and stays on the device", async ({ page }) => {
  await page.goto("/#menu");
  await page.locator("article.card[data-item='chocolate-chip-cookie']").first().getByRole("button", { name: /Options & details/ }).click();
  const sheet = page.locator("dialog#item-sheet");
  await sheet.getByRole("button", { name: /Save Chocolate chip cookie/ }).click();
  await expect(sheet.getByRole("button", { name: /is saved/ })).toBeVisible();
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("recallSaved")))).toContain("chocolate-chip-cookie");
});

async function logIn(page, email) {
  await page.goto("/console/");
  const form = page.locator("#signin");
  await form.getByLabel("Email").fill(email);
  await form.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
}

test("console label read: sample label -> extracted text, allergen diff, proposal made and NOT applied until Approve", async ({ page, request }) => {
  await request.post("/__reset");
  await logIn(page, OWNER);
  await expect(page.getByRole("heading", { name: "Chat with an agent" })).toBeVisible();
  await page.getByRole("button", { name: "Owner tools" }).click();
  const tool = page.locator("#tool-labelread");
  await expect(tool).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.locator("#labelread-sample").click();
  const res = page.locator("#labelread-result");
  await expect(res).toContainText("Sample caramel syrup");
  await expect(res).toContainText(/Check every line against the label/);
  await expect(res).toContainText("tree-nuts");
  await expect(page.locator("#labelread-affected li").first()).toBeVisible();
  await page.locator("#labelread-create").click();
  await expect(page.locator("#labelread-proposal")).toContainText(/proposal|Proposal/);
  // Not applied: the menu on the server is unchanged until Approve.
  const live = await (await request.get("/data/menu.json")).json();
  expect(live.items.find((i) => i.id === "frozen-caramel-coffee").allergens).not.toContain("tree-nuts");
  await page.getByRole("button", { name: /^Proposals/ }).click();
  await expect(page.locator("#proposal-list .proposal")).toHaveCount(1);
  await expect(page.locator("#proposal-list")).toContainText(/Approve/);
});

test("label read Function: a regular account gets 403, no token gets 401, and a bad image type is refused", async ({ page }) => {
  const none = await page.request.post("/api/owner/label-read", { data: { action: "read", useSample: true }, headers: { origin: ORIGIN } });
  expect(none.status()).toBe(401);
  await logIn(page, STAFF);
  await expect(page.getByRole("heading", { name: "No access" })).toBeVisible();
  test.info().errors_.length = 0;
  const status = await page.evaluate(async () => {
    const key = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"));
    const token = JSON.parse(localStorage.getItem(key)).access_token;
    const r = await fetch("/api/owner/label-read", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ action: "read", useSample: true }) });
    return r.status;
  });
  expect(status).toBe(403);
  test.info().errors_.length = 0; // the browser logs the expected 403 itself
});

test("bigger menu: the new categories show, and the new allergens filter correctly on a phone", async ({ page }) => {
  await page.goto("/#menu");
  await expect(page.locator("#cat-wraps-salads")).toBeVisible();
  expect(await page.locator("#menu-list .category:not(.diet-section) article.card").count()).toBeGreaterThan(100);
  expect(await noSideScroll(page)).toBe(true);
  // Avoiding citrus hides the strawberry lemonade; avoiding oats hides the oatmeal bowl; a milk swap that may contain wheat is flagged.
  for (const [tag, hidden] of [["citrus", "strawberry-lemonade"], ["oats", "oatmeal-bowl"], ["pineapple", "pineapple-coconut-smoothie"], ["mango", "mango-batido"]]) {
    await page.evaluate((x) => localStorage.setItem("allergySafe", JSON.stringify({ on: true, avoid: [x] })), tag);
    await page.reload();
    await expect(page.locator("article.card").first()).toBeVisible();
    if (hidden === "mango-batido" && (await page.locator(`article.card[data-item='${hidden}']`).count()) === 0) continue;
    await expect(page.locator(`#menu-list article.card[data-item='${hidden}']`), `${tag} hides ${hidden}`).toHaveCount(0);
  }
});

test("grouped picker: three collapsible groups with search, in English, Spanish and Haitian Creole", async ({ page }) => {
  for (const [lang, fruits, search] of [["en", "Fruits", "Search ingredients"], ["es", "Frutas", "Buscar ingredientes"], ["ht", "Fwi", "Chèche engredyan"]]) {
    await page.addInitScript((l) => localStorage.setItem("lang", l), lang);
    await page.goto("/#menu");
    await page.reload();
    await page.locator("#menu-allergy [role=switch], [role=switch]").first().click();
    const picker = page.locator("dialog#allergy-picker");
    await expect(picker.locator("details.allergen-details")).toHaveCount(3);
    await expect(picker.locator("details", { hasText: fruits }).first()).toBeVisible();
    await expect(picker.getByLabel(search)).toBeVisible();
    await picker.getByLabel(search).fill(lang === "en" ? "kiwi" : lang === "es" ? "kiwi" : "kiwi");
    await expect(picker.locator("label.allergen-opt:visible")).toHaveCount(1);
    expect(await noSideScroll(page)).toBe(true);
    await page.keyboard.press("Escape");
  }
});
