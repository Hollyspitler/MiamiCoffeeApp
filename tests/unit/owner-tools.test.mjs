// Owner tools: supplier-label re-checks, Square sync, photo import, weekly review, audit; poll and insights Functions.
// Pure cores first, then the Functions with fake GitHub / Square, in-memory Blobs and fake Supabase. No network.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setup, request } from "../helpers.mjs";
import { fakeSquare } from "../fakes.mjs";
import { setSquareFetch } from "../../netlify/functions/_lib/square.mjs";
import { parseLabel, labelImpact, parseSquareCatalog, squareDiff, importDraft, weeklyReview, allergenChanges, slug } from "../../netlify/functions/_lib/owner-core.mjs";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";
import { applyOperations } from "../../netlify/functions/_lib/operations.mjs";
import { resetLimits } from "../../netlify/functions/_lib/limits.mjs";
import { hasForbiddenClaim } from "../../public/js/menu-core.js";
import { SQUARE_CATALOG } from "../fakes.mjs";
import recheck from "../../netlify/functions/owner-recheck.mjs";
import square from "../../netlify/functions/square-sync.mjs";
import importFn from "../../netlify/functions/owner-import.mjs";
import weekly from "../../netlify/functions/owner-weekly.mjs";
import audit from "../../netlify/functions/owner-audit.mjs";
import approve from "../../netlify/functions/agents-approve.mjs";
import availability from "../../netlify/functions/availability.mjs";
import poll, { POLL_OPTIONS } from "../../netlify/functions/poll.mjs";
import insights from "../../netlify/functions/insights.mjs";

const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const applied = async (ops) => { const r = await applyOperations(menu, ops); assert.ok(!r.error, r.error); const v = validateMenu(r.menu); assert.deepEqual(v.errors, []); return r.menu; };

test("parseLabel: contains vs may contain, wheat implies gluten, sensitivities found", () => {
  const l = parseLabel("Ingredients: oats, water, sunflower oil, soy lecithin. Contains: soy. May contain tree nuts and sesame. Processed in a facility with milk.");
  assert.deepEqual(l.allergens, ["soybeans"]);
  assert.deepEqual(l.mayContain.sort(), ["milk", "sesame", "tree-nuts"]);
  assert.ok(l.sensitivities.includes("gluten"), "oats list gluten");
  assert.deepEqual(parseLabel("Contains wheat flour, cinnamon.").sensitivities.sort(), ["cinnamon", "gluten"]);
  assert.deepEqual(parseLabel("").allergens, []);
});

test("labelImpact: an oat milk label that adds soy lists every item that offers or names oat milk, and proposes valid operations", async () => {
  const label = parseLabel("Contains: soy. May contain tree nuts.");
  const imp = labelImpact(menu, { name: "Oat milk", optionId: "oat-milk" }, label);
  const ids = imp.affectedItems.map((a) => a.itemId);
  for (const id of ["cortadito", "cafe-con-leche", "iced-latte", "matcha-latte", "lavender-latte", "overnight-oats"]) assert.ok(ids.includes(id), id);
  assert.equal(imp.needsRecheck, true);
  assert.deepEqual(imp.optionMayContain, ["tree-nuts"]);
  assert.ok(imp.operations.some((o) => o.op === "update_modifier_option" && o.optionId === "oat-milk"));
  const after = await applied(imp.operations);
  assert.ok(after.modifierGroups.find((g) => g.id === "milk").options.find((o) => o.id === "oat-milk").allergens.includes("soybeans"));
  const lav = after.items.find((i) => i.id === "lavender-latte");
  assert.ok(lav.allergens.includes("soybeans") && !lav.dietary.includes("nut-free") && lav.allergensReviewed === undefined);
  // Adding milk to a vegan item removes the vegan tag instead of producing an invalid menu.
  const milk = labelImpact(menu, { name: "Oat milk", optionId: "oat-milk" }, parseLabel("Contains: milk."));
  await applied(milk.operations);
  assert.ok(milk.changes.some((c) => c.droppedDiet?.includes("vegan")));
  // A label with nothing new needs no re-check.
  assert.equal(labelImpact(menu, { name: "Oat milk", optionId: "oat-milk" }, { allergens: [], sensitivities: [], mayContainSensitivities: [] }).operations.length, 0);
});

test("labelImpact: the owner can list items by hand, and removals are only reported", () => {
  const imp = labelImpact(menu, { name: "House syrup", itemIds: ["flan"] }, { allergens: ["peanuts"] });
  assert.deepEqual(imp.affectedItems.map((a) => a.itemId), ["flan"]);
  assert.deepEqual(imp.operations[0].changes.allergens.sort(), ["eggs", "milk", "peanuts"]);
  const rm = labelImpact(menu, { name: "Almond milk", optionId: "almond-milk" }, { allergens: [] });
  assert.equal(rm.operations.length, 0);
  assert.ok(rm.changes[0].possibleRemoval.allergens.includes("tree-nuts"), "reported, never applied");
});

test("Square: catalog parsing, price and add operations, hidden drafts, validation", async () => {
  const items = parseSquareCatalog(SQUARE_CATALOG);
  assert.equal(items.length, 3, "deleted and variation-less objects are skipped");
  const d = squareDiff(menu, items, { today: "2026-12-10" });
  assert.deepEqual(d.lines.map((l) => l.kind).sort(), ["add", "price", "price"]);
  assert.ok(d.operations.some((o) => o.op === "set_price" && o.itemId === "cortadito" && o.price === 4));
  assert.ok(d.operations.some((o) => o.op === "set_price" && o.itemId === "mamey-batido" && o.sizeId === "24oz" && o.price === 8));
  const add = d.operations.find((o) => o.op === "add_item");
  assert.equal(add.item.availability.status, "hidden");
  assert.equal(add.item.categoryId, "smoothies");
  assert.deepEqual(add.item.allergens, []);
  await applied(d.operations);
  assert.ok(d.notInPos.length > 50);
});

test("photo import: rows become hidden, unconfirmed drafts; bad rows and duplicates are skipped", async () => {
  const r = importDraft(menu, [{ name: "Cortadito", price: 3.75 }, { name: "Oat milk latte", price: 5.75 }, { name: "", price: 3 }, { name: "Flan!!", price: 4.5 }, { name: "Free", price: 0 }], { today: "2026-12-10" });
  assert.deepEqual(r.lines.map((l) => l.name), ["Oat milk latte"]);
  assert.equal(r.skipped.length, 4, "duplicate names (Cortadito, Flan!!), empty and zero-price rows");
  const after = await applied(r.operations);
  const item = after.items.find((i) => i.id === "oat-milk-latte");
  assert.equal(item.availability.status, "hidden");
  assert.equal(item.nutritionSource.status, "estimated");
  assert.equal(item.allergensReviewed, undefined);
  assert.equal(slug("Café con Leche!"), "cafe-con-leche");
});

test("weekly review and audit diffs", () => {
  const w = weeklyReview(menu, { soldLog: { "2026-12-08": { flan: 2 }, "2026-12-09": { flan: 1, cortadito: 1 } }, rechecks: [] });
  assert.equal(w.unreviewed.length, menu.items.length);
  assert.deepEqual(w.soldPatterns[0], { itemId: "flan", name: "Flan", times: 3 });
  const m2 = structuredClone(menu);
  m2.items.find((i) => i.id === "flan").allergens.push("tree-nuts");
  m2.items.find((i) => i.id === "flan").allergensReviewed = { date: "2026-12-10", by: "owner" };
  m2.modifierGroups[0].options[1].allergens = ["soybeans"];
  const ch = allergenChanges(menu, m2);
  assert.deepEqual(ch.map((c) => c.kind).sort(), ["item-changed", "option-changed", "reviewed"]);
  assert.deepEqual(allergenChanges(menu, menu), []);
});

let env;
beforeEach(async () => {
  env = await setup();
  resetLimits();
  process.env.SQUARE_ACCESS_TOKEN = "sq-test-token";
  env.square = fakeSquare();
  setSquareFetch(env.square.fetch);
  delete process.env.POLL_PRESENTER_CODE; delete process.env.INSIGHTS_ENABLED;
});
const post = (fn, path, body, token) => fn(request(path, { method: "POST", token, body }));

test("owner Functions need a super_admin (401 without a token, 403 for a customer)", async () => {
  for (const [fn, path, method, body] of [[recheck, "/api/owner/recheck", "GET"], [square, "/api/square/sync", "POST", {}], [importFn, "/api/owner/import", "POST", { rows: [] }], [weekly, "/api/owner/weekly", "GET"], [audit, "/api/owner/audit", "GET"]]) {
    assert.equal((await fn(request(path, { method, body }))).status, 401, path);
    assert.equal((await fn(request(path, { method, body, token: env.user }))).status, 403, path);
    assert.ok((await fn(request(path, { method, body, token: env.admin }))).status < 400, path);
  }
  assert.equal((await insights(request("/api/insights", { token: env.user }))).status, 403);
});

test("Square sync Function: reads only (GET), builds a signed proposal, never writes the menu or Square", async () => {
  const res = await post(square, "/api/square/sync", {}, env.admin);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.posItems, 3);
  assert.ok(body.proposal.id && body.proposal.status === "pending");
  assert.ok(env.square.calls.every((c) => c.startsWith("GET https://connect.squareupsandbox.com/v2/catalog/list")), env.square.calls.join("|"));
  assert.deepEqual(env.gh.calls.filter((c) => !c.startsWith("GET")), [], "nothing was written to GitHub");
  process.env.SQUARE_ACCESS_TOKEN = "";
  assert.equal((await post(square, "/api/square/sync", {}, env.admin)).status, 503);
  process.env.SQUARE_ACCESS_TOKEN = "wrong";
  assert.equal((await post(square, "/api/square/sync", {}, env.admin)).status, 502);
});

test("recheck Function: alert lists affected items, proposal is pending, resolve closes the alert", async () => {
  const res = await post(recheck, "/api/owner/recheck", { product: { name: "Oat milk", optionId: "oat-milk" }, text: "Contains: soy. May contain tree nuts." }, env.admin);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(body.alert.affected.length >= 6 && body.proposal.status === "pending");
  const list = await (await recheck(request("/api/owner/recheck", { token: env.admin }))).json();
  assert.equal(list.alerts.length, 1);
  const wk = await (await weekly(request("/api/owner/weekly", { token: env.admin }))).json();
  assert.equal(wk.rechecks.length, 1);
  await post(recheck, "/api/owner/recheck", { resolve: body.alert.id }, env.admin);
  assert.equal((await (await recheck(request("/api/owner/recheck", { token: env.admin }))).json()).alerts.length, 0);
  assert.equal((await post(recheck, "/api/owner/recheck", { product: {} }, env.admin)).status, 400);
});

test("weekly: one tap makes one proposal; approve it and the audit trail shows who and when", async () => {
  await post(availability, "/api/availability", { itemId: "flan", soldOut: true }, env.admin);
  const wk = await (await weekly(request("/api/owner/weekly", { token: env.admin }))).json();
  assert.equal(wk.soldPatterns[0].itemId, "flan");
  const r = await (await post(weekly, "/api/owner/weekly", { reviewed: ["flan"] }, env.admin)).json();
  assert.equal(r.proposal.review.items.length, 1);
  assert.equal((await post(weekly, "/api/owner/weekly", { reviewed: ["nope"] }, env.admin)).status, 400);
  const ok = await post(approve, "/api/agents/approve", { id: r.proposal.id }, env.admin);
  assert.equal(ok.status, 200);
  const a = await (await audit(request("/api/owner/audit", { token: env.admin }))).json();
  assert.equal(a.entries.length, 1);
  assert.equal(a.entries[0].changes[0].kind, "reviewed");
  assert.ok(a.entries[0].commitSha && a.entries[0].approvedBy && a.entries[0].at);
});

test("import Function: rows become a hidden-draft proposal", async () => {
  const r = await (await post(importFn, "/api/owner/import", { rows: [{ name: "Guava Tart", price: 4 }] }, env.admin)).json();
  assert.equal(r.lines.length, 1);
  assert.ok(r.proposal.review.items.some((l) => /Guava Tart/.test(JSON.stringify(l))));
});

test("poll: validated options, one vote per device, rate limit, reset needs the owner or the presenter code", async () => {
  const get = async () => (await poll(request("/api/poll"))).json();
  assert.deepEqual(Object.keys((await get()).counts), POLL_OPTIONS);
  const vote = (option, voter, extra = {}) => post(poll, "/api/poll", { option, voter, ...extra });
  const v1 = "a".repeat(32), v2 = "b".repeat(32);
  assert.equal((await vote("mamey-batido", v1)).status, 200);
  const again = await vote("guava-lemonade", v1);
  assert.equal(again.status, 409, "one vote per device");
  assert.equal((await again.json()).counts["guava-lemonade"], 0);
  assert.equal((await vote("mamey-batido", v2)).status, 200);
  assert.equal((await get()).counts["mamey-batido"], 2);
  assert.equal((await vote("not-a-drink", "c".repeat(32))).status, 400);
  assert.equal((await vote("mamey-batido", "short")).status, 400);
  assert.equal((await poll(request("/api/poll", { method: "POST", body: { option: "mamey-batido", voter: "d".repeat(32) }, origin: "https://evil.test" }))).status, 403);
  assert.equal((await poll(request("/api/poll", { method: "POST", body: { option: "x".repeat(9000) } }))).status, 413);
  // reset: no code, wrong code, a customer account: refused. Owner token or the presenter code: allowed.
  assert.equal((await post(poll, "/api/poll", { reset: true })).status, 403);
  process.env.POLL_PRESENTER_CODE = "s3cret-code";
  assert.equal((await post(poll, "/api/poll", { reset: true, code: "wrong" })).status, 403);
  assert.equal((await post(poll, "/api/poll", { reset: true }, env.user)).status, 403);
  assert.equal((await get()).total, 2, "refused resets changed nothing");
  assert.equal((await post(poll, "/api/poll", { reset: true, code: "s3cret-code" })).status, 200);
  assert.equal((await get()).total, 0);
  assert.equal((await vote("mamey-batido", v1)).status, 200, "a new round lets a device vote again");
  assert.equal((await post(poll, "/api/poll", { reset: true }, env.admin)).status, 200, "the signed-in owner can reset without the code");
});

test("poll: rate limit stops a flood from one connection and failed reset codes are limited", async () => {
  let blocked = 0;
  for (let i = 0; i < 40; i++) {
    const res = await post(poll, "/api/poll", { option: "mamey-batido", voter: i.toString(16).padStart(32, "0") });
    if (res.status === 429) blocked++;
  }
  assert.ok(blocked >= 10, `blocked ${blocked}`);
  resetLimits();
  process.env.POLL_PRESENTER_CODE = "x1";
  const codes = [];
  for (let i = 0; i < 8; i++) codes.push((await post(poll, "/api/poll", { reset: true, code: `bad${i}` })).status);
  assert.ok(codes.includes(429));
});

test("insights: off by default; on, it counts only fixed lists, no free text, owner reads", async () => {
  assert.equal((await post(insights, "/api/insights", { type: "filter", key: "milk" })).status, 404);
  process.env.INSIGHTS_ENABLED = "1";
  assert.equal((await post(insights, "/api/insights", { type: "filter", key: "milk" })).status, 204);
  assert.equal((await post(insights, "/api/insights", { type: "filter", key: "milk" })).status, 204);
  assert.equal((await post(insights, "/api/insights", { type: "search", key: "iced" })).status, 204);
  for (const bad of [{ type: "search", key: "my name is Ana" }, { type: "filter", key: "<script>" }, { type: "x", key: "milk" }, { type: "filter" }]) assert.equal((await post(insights, "/api/insights", bad)).status, 400, JSON.stringify(bad));
  const out = await (await insights(request("/api/insights", { token: env.admin }))).json();
  const day = Object.values(out.days)[0];
  assert.deepEqual(day, { filter: { milk: 2 }, search: { iced: 1 } });
  assert.equal(JSON.stringify(out).includes("Ana"), false);
});

test("customer-facing owner-tool copy has no forbidden claims", () => {
  for (const t of ["Contains: soy. May contain tree nuts.", "ask staff", "not yet reviewed by the owner"]) assert.equal(hasForbiddenClaim(t), false);
});
