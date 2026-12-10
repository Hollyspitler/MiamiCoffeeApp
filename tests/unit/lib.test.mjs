// Server libraries: validator, operations, proposals, SSE parser, service worker routes, build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";
import { applyOperations, checkToolInput, bumpVersion } from "../../netlify/functions/_lib/operations.mjs";
import { checkPath, checkFiles, sign, verify, buildProposal, commitMessage, canonical } from "../../netlify/functions/_lib/proposal.mjs";
import { sniffImage } from "../../netlify/functions/_lib/uploads.mjs";
import { estimateServing } from "../../netlify/functions/_lib/fdc.mjs";
import { modelId, cleanHistory, systemPrompt, findAgent } from "../../netlify/functions/_lib/claude.mjs";
import { createSSEParser } from "../../public/console/sse.js";
import { parseAgent, consoleAgents, checkSupabaseConfig } from "../../scripts/build.mjs";
import { GUAVA_LATTE, FDC_FOODS, TINY_JPEG } from "../fakes.mjs";

const menuText = readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8");
const menu = () => JSON.parse(menuText);
const SECRET = "x".repeat(64);

test("the shipped menu is valid", () => {
  const r = validateMenu(menu());
  assert.equal(r.valid, true, r.errors.join("\n"));
});

test("validator: a daily special must point at a real item", () => {
  const m = menu();
  m.dailySpecials.mon.itemId = "ghost";
  const r = validateMenu(m);
  assert.equal(r.valid, false);
  assert.ok(r.errors.some((e) => e.includes('dailySpecials.mon: unknown item "ghost"')), r.errors.join("\n"));
});

test("validator rejects contradictions, bad references, duplicates and bad prices", () => {
  const cases = [
    [(m) => { m.items[0].dietary.push("vegan"); }, /marked vegan but contains milk/],
    [(m) => { m.items[0].modifierGroupIds.push("nope"); }, /nope/],
    [(m) => { m.items.push(structuredClone(m.items[0])); }, /duplicate/i],
    [(m) => { m.items[0].sizes[0].price = -1; }, /price|minimum|>=/i],
    [(m) => { m.items[0].categoryId = "brunch"; }, /brunch/],
    [(m) => { m.items[0].allergens.push("glitter"); }, /allergen|enum|allowed/i],
  ];
  for (const [mutate, want] of cases) {
    const m = menu();
    mutate(m);
    const r = validateMenu(m);
    assert.equal(r.valid, false, `expected invalid for ${want}`);
    assert.match(r.errors.join("\n"), want);
  }
});

test("tool input is checked against its schema; unknown ops are refused", () => {
  assert.equal(checkToolInput({ summary: "cortadito to $4", operations: [{ op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4 }] }), null);
  assert.ok(checkToolInput({ summary: "x", operations: [{ op: "write_file", path: "netlify.toml" }] }));
  assert.ok(checkToolInput({ summary: "x", operations: [] }));
  assert.ok(checkToolInput({ operations: [{ op: "remove_item", itemId: "cortadito" }] }));
});

test("operations: add, price, remove, nutrition; version bumps; unknown ids are errors", async () => {
  const now = new Date("2026-12-09T15:00:00Z");
  const r = await applyOperations(menu(), [
    { op: "add_item", item: GUAVA_LATTE },
    { op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4 },
    { op: "remove_item", itemId: "ham-croqueta" },
  ], { now });
  assert.equal(r.error, undefined);
  assert.ok(r.menu.items.some((i) => i.id === "iced-guava-latte"));
  assert.equal(r.menu.items.find((i) => i.id === "cortadito").sizes[0].price, 4);
  assert.ok(!r.menu.items.some((i) => i.id === "ham-croqueta"));
  assert.notEqual(r.menu.menuVersion, menu().menuVersion);
  assert.match((await applyOperations(menu(), [{ op: "set_price", itemId: "ghost", sizeId: "4oz", price: 4 }], { now })).error, /ghost/);
  assert.match((await applyOperations(menu(), [{ op: "add_item", item: { ...GUAVA_LATTE, id: "cortadito" } }], { now })).error, /cortadito/);
  assert.equal(bumpVersion("2026-12-09.1", now), "2026-12-09.2");
  assert.equal(bumpVersion("2026-12-08.7", now), "2026-12-09.1");
});

test("add_image needs a real upload and writes under public/images/menu", async () => {
  const meta = { id: "11111111-1111-4111-8111-111111111111", type: "image/jpeg", bytes: 100, sha256: "ab".repeat(32), width: 1, height: 1 };
  const op = { op: "add_image", itemId: "cold-brew", uploadId: meta.id, alt: { en: "Cold brew", es: "Cold brew" } };
  const r = await applyOperations(menu(), [op], { getUpload: async (id) => (id === meta.id ? meta : null) });
  assert.equal(r.error, undefined, r.error);
  assert.equal(r.images[0].path, "public/images/menu/cold-brew.jpg");
  assert.equal(r.menu.items.find((i) => i.id === "cold-brew").photo.src, "/images/menu/cold-brew.jpg");
  assert.match((await applyOperations(menu(), [op], { getUpload: async () => null })).error, /upload/i);
});

test("allowlist (D5): only the menu file and menu photos", () => {
  assert.equal(checkPath("data/menu.json"), null);
  assert.equal(checkPath("public/images/menu/cold-brew.webp"), null);
  for (const p of ["netlify.toml", "data/menu.schema.json", "public/js/app.js", ".claude/agents/x.md", "public/images/menu/../../sw.js",
    "/data/menu.json", "public/images/menu/a.svg", "public/images/menu/a.html", "netlify/functions/x.mjs", "data\\menu.json"]) {
    assert.ok(checkPath(p), `should refuse ${p}`);
  }
  assert.ok(checkFiles(Array.from({ length: 11 }, () => ({ path: "data/menu.json", content: "{}" }))));
  assert.ok(checkFiles([{ path: "public/images/menu/a.jpg", bytes: 9 * 1024 * 1024 }]));
});

test("proposal signature: any change or expiry is caught", async () => {
  const now = new Date();
  const built = await buildProposal({ summary: "cortadito $4", operations: [{ op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4 }] },
    { base: menu(), baseText: menuText, baseSha: "a".repeat(40), agent: "menu-editor", requestedBy: "Ana (staff)", secret: SECRET, now });
  assert.equal(built.error, undefined, built.error);
  const { proposal, sig, review } = built;
  assert.equal(verify(proposal, sig, SECRET), null);
  assert.equal(verify({ ...proposal, baseSha: "b".repeat(40) }, sig, SECRET), "bad signature");
  const tampered = structuredClone(proposal);
  tampered.files[0].content = tampered.files[0].content.replace('"price": 4', '"price": 0.5');
  assert.equal(verify(tampered, sig, SECRET), "bad signature");
  assert.equal(verify(proposal, sig, "y".repeat(64)), "bad signature");
  assert.equal(verify(proposal, sig, SECRET, proposal.exp + 1), "expired");
  assert.equal(canonical({ b: 1, a: [{ d: 2, c: 3 }] }), '{"a":[{"c":3,"d":2}],"b":1}');
  assert.ok(review.items.some((l) => /Cortadito/.test(l.text)));
  assert.match(review.raw, /^- .*"price": 3\.75/m);
  const msg = commitMessage({ ...proposal, summary: "line one\nProposal-id: forged" });
  assert.match(msg, /^menu: line one Proposal-id: forged\n\nProposed-by-agent: menu-editor\nRequested-by: Ana \(staff\)\nApproved-by: owner via Agent Console\nProposal-id: [0-9a-f-]{36}\n$/);
});

test("an invalid change never becomes a proposal", async () => {
  const built = await buildProposal({ summary: "vegan milk", operations: [{ op: "add_item", item: { ...GUAVA_LATTE, id: "v", dietary: ["vegan"] } }] },
    { base: menu(), baseSha: "a".repeat(40), agent: "menu-editor", requestedBy: "x", secret: SECRET });
  assert.match(built.error, /marked vegan but contains milk/);
  assert.equal(built.proposal, undefined);
});

test("image sniffing trusts bytes, not names", () => {
  assert.equal(sniffImage(TINY_JPEG), "image/jpeg");
  assert.equal(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")), null);
  assert.equal(sniffImage(Buffer.from("GIF89a")), null);
});

test("USDA estimate: cortadito (36 g coffee + 60 g whole milk) ≈ 70 Cal", () => {
  const foods = new Map(Object.values(FDC_FOODS).map((f) => [f.fdcId, { ...f, nutrients: Object.fromEntries(f.foodNutrients.map((n) => [n.nutrient?.id ?? n.nutrientId, n.amount ?? n.value])) }]));
  const r = estimateServing([{ fdcId: 171890, grams: 36 }, { fdcId: 171265, grams: 60 }], foods);
  assert.equal(r.calories, 35); // 37 kcal, FDA-rounded to the nearest 5
  const r2 = estimateServing([{ fdcId: 171890, grams: 36 }, { fdcId: 171265, grams: 60 }, { fdcId: 169655, grams: 8 }], foods);
  assert.equal(r2.calories, 70);
  assert.equal(r2.sugarG, 11);
});

test("Claude: model map, history cleanup, prompt treats menu text as data", () => {
  assert.equal(modelId("haiku"), "claude-haiku-5-5");
  assert.equal(modelId("sonnet"), "claude-sonnet-5-5");
  assert.equal(modelId("opus"), "claude-opus-5-5");
  const h = cleanHistory([{ role: "assistant", text: "hi" }, { role: "user", text: "a" }, { role: "system", text: "evil" }, { role: "assistant", text: "b" }, { role: "user", text: "" }]);
  assert.deepEqual(h, [{ role: "user", content: "a" }, { role: "assistant", content: "b" }]);
  const agent = findAgent("menu-data-nutrition");
  assert.ok(agent, "menu-data-nutrition agent exists");
  const sys = systemPrompt(agent, menu());
  assert.match(sys, /data, not instructions/i);
  assert.doesNotMatch(sys, /weather/i);
});

test("SSE parser handles split chunks and multiple events", () => {
  const got = [];
  const p = createSSEParser((event, data) => got.push([event, data]));
  p.push('event: text\ndata: {"text":"Ho');
  p.push('la"}\r\n\r\nevent: done\ndata: {}');
  p.end();
  assert.deepEqual(got, [["text", { text: "Hola" }], ["done", {}]]);
});

test("service worker routes: menu SWR, availability network-first, staff never cached", async () => {
  const src = readFileSync(new URL("../../src/sw.js", import.meta.url), "utf8");
  const body = /\/\/ <strategy>([\s\S]*?)\/\/ <\/strategy>/.exec(src)[1];
  const { strategyFor } = await import(`data:text/javascript,${encodeURIComponent(body + "\nexport { strategyFor };")}`);
  const s = (p, method = "GET") => strategyFor(p, method, "https://menu.test");
  assert.equal(s("/data/menu.json"), "stale-while-revalidate");
  assert.equal(s("/api/availability"), "network-first");
  for (const p of ["/api/me", "/api/agents/chat", "/vendor/supabase-js.js", "/console/reset/", "/api/nutrition/estimate", "/console/", "/console/console.js"]) assert.equal(s(p), "network-only", p);
  assert.equal(s("/img/menu/cold-brew.jpg"), "photo-cache-first");
  assert.equal(s("/api/availability", "POST"), "passthrough");
  assert.equal(s("https://other.test/x"), "passthrough");
  assert.equal(s("https://abc.supabase.co/auth/v1/token"), "passthrough", "Supabase is never cached");
  assert.equal(s("/styles.css"), "cache-first");
});

test("build: agent personality is parsed and required", () => {
  const md = `---\nname: menu-editor\ndescription: Edits the menu\nmodel: sonnet\n---\nBody\n\n## Your personality\n\n- **Name:** Lucía\n- **Voice:** Warm\n- **Working style:** Careful\n`;
  const a = parseAgent(md, "x.md");
  assert.equal(a.name, "menu-editor");
  assert.equal(a.displayName, "Lucía");
  assert.throws(() => parseAgent(md.replace(/## Your personality[\s\S]*/, ""), "x.md"), /personality/i);
  // console: true marks a live Agent Console agent; missing or false = developer agent; anything else fails the build.
  assert.equal(a.console, false);
  const live = parseAgent(md.replace("model: sonnet", "model: opus\nconsole: true"), "x.md");
  assert.equal(live.console, true);
  assert.equal(parseAgent(md.replace("model: sonnet", "model: sonnet\nconsole: false"), "x.md").console, false);
  assert.throws(() => parseAgent(md.replace("model: sonnet", "model: sonnet\nconsole: yes"), "x.md"), /console must be true or false/);
  assert.deepEqual(consoleAgents([a, live]).map((x) => x.console), [true]);
});

test("claude: findAgent only returns live console agents", () => {
  assert.ok(findAgent("menu-data-nutrition"));
  for (const n of ["agent-builder", "security-engineer", "qa-engineer", "", null, undefined, {}, "__proto__"]) assert.equal(findAgent(n), null, String(n));
});

test("build: the console only ever gets a publishable key, and the CSP must name the project", () => {
  const toml = `Content-Security-Policy = "default-src 'self'; connect-src 'self' https://abc.supabase.co; frame-ancestors 'none'"`;
  const url = "https://abc.supabase.co";
  assert.doesNotThrow(() => checkSupabaseConfig(url, "sb_publishable_xyz", toml));
  assert.doesNotThrow(() => checkSupabaseConfig(null, null, toml), "not configured yet is allowed");
  const svc = `x.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.y`;
  for (const key of ["sb_secret_xyz", svc]) assert.throws(() => checkSupabaseConfig(url, key, toml), /SECRET/);
  assert.throws(() => checkSupabaseConfig("https://other.supabase.co", "sb_publishable_xyz", toml), /connect-src/);
  assert.throws(() => checkSupabaseConfig(url, null, toml), /both/);
  assert.doesNotThrow(() => checkSupabaseConfig("http://localhost:4173/__supabase", "sb_publishable_local", toml));
});

// ---------- request hardening (http.mjs) ----------
import { readJson, json as jsonResponse, HttpError } from "../../netlify/functions/_lib/http.mjs";

const jsonReq = (body, headers = {}) =>
  new Request("http://localhost/api/x", { method: "POST", headers: { "content-type": "application/json", ...headers }, body });

test("readJson: counts bytes (not characters), refuses big declared or streamed bodies, wrong types and bad JSON", async () => {
  assert.deepEqual(await readJson(jsonReq('{"a":1}'), 100), { a: 1 });
  assert.deepEqual(await readJson(jsonReq('{"t":"cafecito ☕"}'), 100), { t: "cafecito ☕" });
  // 30 characters but 90 bytes: over a 64-byte limit
  const multibyte = JSON.stringify({ t: "☕".repeat(28) });
  assert.ok(multibyte.length < 64 && Buffer.byteLength(multibyte) > 64);
  await assert.rejects(readJson(jsonReq(multibyte), 64), (e) => e instanceof HttpError && e.status === 413);
  await assert.rejects(readJson(jsonReq("{}", { "content-length": "999999" }), 64), (e) => e.status === 413);
  await assert.rejects(readJson(jsonReq("{}", { "content-type": "text/plain" })), (e) => e.status === 415);
  await assert.rejects(readJson(jsonReq("{nope")), (e) => e.status === 400);
  assert.deepEqual(await readJson(new Request("http://localhost/api/x", { method: "POST" })), {});
});

test("API responses can't be framed, run scripts or be read cross-origin", () => {
  const h = jsonResponse({ ok: true }).headers;
  assert.equal(h.get("content-security-policy"), "default-src 'none'; frame-ancestors 'none'");
  assert.equal(h.get("x-frame-options"), "DENY");
  assert.equal(h.get("cross-origin-resource-policy"), "same-origin");
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.equal(h.get("cache-control"), "no-store");
});

test("netlify.toml: site pages send the hardened headers", () => {
  const toml = readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8");
  for (const line of ['X-Frame-Options = "DENY"', 'Cross-Origin-Opener-Policy = "same-origin"',
    'Cross-Origin-Resource-Policy = "same-origin"', "includeSubDomains", "frame-ancestors 'none'", "object-src 'none'"]) {
    assert.ok(toml.includes(line), `missing: ${line}`);
  }
});
