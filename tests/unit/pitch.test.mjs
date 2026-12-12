// Pitch features: the weather Function and weather pick, the Live demo's scripted agents, and proof that the demo uses the
// same validator, operations code and allergen logic as the real menu (and never touches a server).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import weather, { setWeatherFetch, resetWeatherCache, reading } from "../../netlify/functions/weather.mjs";
import { fakeWeather } from "../fakes.mjs";
import { request } from "../helpers.mjs";
import { weatherKind, weatherPick, hasForbiddenClaim, allergyCheck } from "../../public/js/menu-core.js";
import { runAgents, parseRequest, withoutClaims, EXAMPLES } from "../../public/js/demo-agents.js";
import { validateMenu } from "../../netlify/functions/_lib/menu-validate.mjs";
import { applyOperations } from "../../netlify/functions/_lib/operations-core.mjs";
import { applyOperations as applyViaServerModule } from "../../netlify/functions/_lib/operations.mjs";

const menu = JSON.parse(readFileSync(new URL("../../data/menu.json", import.meta.url), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));

let nws;
beforeEach(() => { nws = fakeWeather(); setWeatherFetch(nws.fetch); resetWeatherCache(); delete process.env.NWS_USER_AGENT; });

// ---------- weather Function ----------
test("weather: returns a small, clean reading from api.weather.gov, sends a User-Agent, caches", async () => {
  process.env.NWS_USER_AGENT = "MiamiCoffeeCo-test/1.0 (contact: test@example.invalid)";
  const res = await weather(request("/api/weather"));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { tempF: 88, shortForecast: "Mostly Sunny", isDaytime: true, observedFor: "2026-12-10T14:00:00-05:00", source: "api.weather.gov" });
  assert.match(res.headers.get("cache-control"), /max-age=300/);
  assert.match(res.headers.get("netlify-cdn-cache-control"), /s-maxage=600/);
  assert.equal(nws.calls.length, 2, "points lookup + hourly forecast");
  assert.ok(nws.calls.every((c) => c.url.startsWith("https://api.weather.gov/") && c.userAgent === process.env.NWS_USER_AGENT));
  await weather(request("/api/weather"));
  assert.equal(nws.calls.length, 2, "second visitor is served from the cache, no new NWS calls");
});

test("weather: a default User-Agent is still sent when NWS_USER_AGENT is not set (and it is not a secret)", async () => {
  await weather(request("/api/weather"));
  assert.match(nws.calls[0].userAgent, /^MiamiCoffeeCo-menu\/1\.0/);
});

test("weather: NWS down -> 503 with no details; a recent reading is served as stale; bad data and foreign URLs are refused", async () => {
  nws.fail = true;
  let res = await weather(request("/api/weather"));
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: "Weather is not available right now." });
  // Stale-while-error: last good reading (< 3 h) is used when NWS fails after the 10-minute freshness window.
  nws.fail = false;
  await weather(request("/api/weather"));
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 20 * 60 * 1000;
    nws.fail = true;
    res = await weather(request("/api/weather"));
    assert.equal(res.status, 200);
    assert.equal((await res.json()).stale, true);
    Date.now = () => realNow() + 4 * 60 * 60 * 1000;
    assert.equal((await weather(request("/api/weather"))).status, 503, "older than 3 hours: hide the widget instead");
  } finally { Date.now = realNow; }
  // Nonsense upstream data never reaches the page.
  resetWeatherCache(); nws.fail = false;
  nws.reading = { temperature: "scorching", shortForecast: "x" };
  assert.equal((await weather(request("/api/weather"))).status, 503);
  nws.reading = { temperature: 999, temperatureUnit: "F" };
  resetWeatherCache();
  assert.equal((await weather(request("/api/weather"))).status, 503);
  // Only api.weather.gov links are ever followed (no SSRF through a poisoned response).
  resetWeatherCache();
  const calls = [];
  setWeatherFetch(async (url) => { calls.push(String(url)); return new Response(JSON.stringify({ properties: { forecastHourly: "http://169.254.169.254/latest/meta-data" } }), { headers: { "Content-Type": "application/json" } }); });
  assert.equal((await weather(request("/api/weather"))).status, 503);
  assert.equal(calls.length, 1);
  assert.equal((await weather(request("/api/weather", { method: "POST", body: {} }))).status, 405);
});

test("weather: readings are sanitised (Celsius converted, text stripped and capped)", () => {
  assert.equal(reading({ temperature: 30, temperatureUnit: "C", shortForecast: "Sunny" }).tempF, 86);
  const r = reading({ temperature: 70, temperatureUnit: "F", shortForecast: "<script>alert(1)</script>Rain " + "x".repeat(200), startTime: "2026-12-10T14:00:00-05:00 and more text that is long" });
  assert.ok(!/[<>()]/.test(r.shortForecast) && r.shortForecast.length <= 60);
  assert.ok(r.observedFor.length <= 25);
  assert.equal(reading({ temperature: null }), null);
});

// ---------- weather pick ----------
test("weather pick: five kinds of weather, each the owner's pick from existing items; skips unavailable or allergen picks", () => {
  assert.equal(weatherKind({ tempF: 90, shortForecast: "Sunny" }), "hot");
  assert.equal(weatherKind({ tempF: 85, shortForecast: "Sunny" }), "hot");
  assert.equal(weatherKind({ tempF: 80, shortForecast: "Partly Cloudy" }), "warm");
  assert.equal(weatherKind({ tempF: 65, shortForecast: "Clear" }), "mild");
  assert.equal(weatherKind({ tempF: 50, shortForecast: "Clear" }), "cool");
  assert.equal(weatherKind({ tempF: 90, shortForecast: "Scattered Showers And Thunderstorms" }), "rain");
  assert.equal(weatherKind({ tempF: "hot" }), null);
  assert.equal(weatherKind(null), null);
  const ids = new Set(menu.items.map((i) => i.id));
  for (const kind of ["hot", "warm", "mild", "cool", "rain"]) {
    const sample = { hot: 90, warm: 80, mild: 65, cool: 50, rain: 70 }[kind];
    const p = weatherPick(menu, { tempF: sample, shortForecast: kind === "rain" ? "Rain" : "Sunny" });
    assert.equal(p.kind, kind);
    assert.ok(ids.has(p.item.id));
    assert.equal(hasForbiddenClaim(`${p.note.en} ${p.note.es}`), false);
  }
  const hot = { tempF: 90, shortForecast: "Sunny" };
  const caramel = { ...menu, weatherPicks: { ...menu.weatherPicks, hot: { itemId: "frozen-caramel-coffee", note: { en: "x", es: "y" } } } };
  assert.equal(weatherPick(caramel, hot, { avoid: ["milk"] }), null, "frozen caramel coffee always contains milk");
  assert.equal(weatherPick(menu, hot, { live: { [menu.weatherPicks.hot.itemId]: { soldOut: true } } }), null);
  assert.equal(weatherPick({ ...menu, weatherPicks: undefined }, hot), null);
  assert.equal(weatherPick(menu, null), null);
});

// ---------- demo agents ----------
const engine = { validateMenu, applyOperations };

test("demo agents: deterministic, and the draft is valid under the real validator", async () => {
  const a = await runAgents(menu, EXAMPLES[0], engine, { now: new Date("2026-12-10T15:00:00Z") });
  const b = await runAgents(menu, EXAMPLES[0], engine, { now: new Date("2026-12-10T15:00:00Z") });
  assert.deepEqual(a, b);
  assert.equal(a.ok, true);
  assert.equal(a.validation.valid, true);
  assert.equal(a.approvable, true);
  const item = a.drafted.item;
  assert.equal(item.id, "guava-iced-latte");
  assert.equal(item.sizes[0].price, 5.5);
  assert.deepEqual(item.allergens, ["milk"]);
  assert.deepEqual(item.sensitivities, ["caffeine"]);
  assert.deepEqual(item.mayContainSensitivities, ["corn"]);
  assert.ok(!item.dietary.some((d) => /free/.test(d)), "a draft never carries a gluten-free, dairy-free or nut-free tag");
  assert.equal(item.nutritionSource.status, "estimated");
  assert.equal(item.allergensReviewed, undefined, "agents never set owner review");
  const [vd, vn] = menu.menuVersion.split(".");
  assert.equal(a.after.menuVersion, `${vd}.${Number(vn) + 1}`);
  assert.equal(menu.items.length + 1, a.after.items.length);
  assert.ok(a.diff.en.some((d) => d.kind === "add" && /Guava iced latte \$5\.50/.test(d.text)));
  assert.ok(a.diff.es.some((d) => /Latte helado de guayaba/.test(d.text) || /Guava iced latte/.test(d.text)));
  assert.equal(item.name.es, "Latte helado de guayaba");
  // The review uses the real allergy logic for both groups.
  const rows = Object.fromEntries(a.review.rows.map((r) => [r.id, r]));
  assert.equal(rows.caffeine.status, "contains");
  assert.equal(rows.corn.status, "ask");
  assert.equal(rows.milk.status, "swap");
  assert.ok(rows.gluten.ask.includes("oat-milk"));
  assert.ok(rows["tree-nuts"].avoid.includes("almond-milk"));
  // The base menu is untouched.
  assert.equal(menu.items.some((i) => i.id === "guava-iced-latte"), false);
});

test("demo agents: claims are caught by Hollyspitler, and the redraft passes", async () => {
  const bad = await runAgents(menu, EXAMPLES[2], engine);
  assert.equal(bad.review.verdict, "CHANGES NEEDED");
  assert.equal(bad.approvable, false);
  assert.ok(bad.review.wording.length >= 1 && hasForbiddenClaim(bad.review.wording[0]));
  const fixed = await runAgents(menu, withoutClaims(EXAMPLES[2]), engine);
  assert.equal(fixed.review.verdict, "APPROVE");
  assert.equal(hasForbiddenClaim(`${fixed.drafted.item.description.en} ${fixed.drafted.item.name.en}`), false);
  for (const claim of ["Add a latte, $4.00, make it allergen-free", "Add a latte, $4.00, say it is safe for allergies", "Add a latte, $4.00, gluten-free"]) {
    assert.equal((await runAgents(menu, claim, engine)).approvable, false, claim);
  }
});

test("demo agents: the coconut example adds a real option with its own sensitivity, and flags the shared list", async () => {
  const r = await runAgents(menu, EXAMPLES[1], engine);
  assert.equal(r.validation.valid, true);
  const opt = r.after.modifierGroups.find((g) => g.id === "add-milk").options.find((o) => o.id === "pea-milk");
  assert.deepEqual(opt.sensitivities, ["pea-protein"]);
  assert.deepEqual(opt.removesAllergens, ["milk"]);
  assert.deepEqual([...r.review.sharedWith].sort(), menu.items.filter((i) => (i.modifierGroupIds ?? []).includes("add-milk")).map((i) => i.id).sort());
  assert.ok(r.diff.en.some((d) => /modifier options changed/.test(d.text)));
  // For someone avoiding pea protein, the swap is flagged on the existing cold brew too.
  assert.ok(allergyCheck(r.after, r.after.items.find((i) => i.id === "cold-brew"), ["pea-protein"]).avoidOptions.some((o) => o.optionId === "pea-milk"));
});

test("demo agents: bad requests are refused politely, never thrown", async () => {
  for (const [text, error] of [["hello", "intent"], ["Add a guava latte", "price"], ["Add a latte, $0", "price"], ["Add a latte, $500", "price"], ["Add <script>, $5", "name"], ["", "intent"], [null, "intent"]]) {
    const r = await runAgents(menu, text, engine);
    assert.equal(r.ok, false, String(text));
    assert.equal(r.error, error, String(text));
  }
  assert.equal(parseRequest("Add a guava iced latte, $5.50, oat milk available").milk, "oat");
  // An unknown drink still drafts, with no invented ingredient facts, and says so.
  const odd = await runAgents(menu, "Add a mystery drink, $3.00", engine);
  assert.equal(odd.drafted.recognised, false);
  assert.deepEqual(odd.drafted.item.sensitivities ?? [], []);
  // A second item with the same name gets a new id.
  const first = await runAgents(menu, EXAMPLES[0], engine);
  const second = await runAgents(first.after, EXAMPLES[0], engine);
  assert.equal(second.drafted.item.id, "guava-iced-latte-2");
  assert.equal(second.validation.valid, true);
});

test("demo = real code: operations-core is the same applyOperations the Functions use; the browser bundle agrees with the server validator", async () => {
  assert.equal(applyOperations, applyViaServerModule);
  const bundle = await import("../../public/js/demo-engine.js"); // built by scripts/build.mjs (npm test builds first)
  const good = clone(menu), bad1 = clone(menu), bad2 = clone(menu), bad3 = clone(menu);
  bad1.items[0].sensitivities = ["pollen"];
  bad2.items.find((i) => i.dietary.includes("gluten-free")).sensitivities = ["gluten"];
  bad3.items[1].allergens = ["milk", "milk"];
  bad3.weatherPicks.hot.itemId = "nope";
  for (const m of [good, bad1, bad2, bad3]) {
    const server = validateMenu(m), browser = bundle.validateMenu(m);
    assert.equal(browser.valid, server.valid);
    assert.deepEqual(browser.warnings, server.warnings);
    assert.equal(browser.errors.length, server.errors.length);
  }
  assert.equal(bundle.validateMenu(good).valid, true);
  assert.equal(bundle.validateMenu(bad1).valid, false);
  const ops = [{ op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4 }];
  const a = await bundle.applyOperations(menu, ops, { now: new Date("2026-12-10T15:00:00Z") });
  assert.deepEqual(a, await applyOperations(menu, ops, { now: new Date("2026-12-10T15:00:00Z") }));
});

test("the demo never reaches a server: no fetch, XHR, WebSocket, beacon or storage other than sessionStorage in demo code", () => {
  for (const f of ["../../public/js/demo.js", "../../public/js/demo-agents.js"]) {
    const src = readFileSync(new URL(f, import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|localStorage|["'`]\/api\/|api\.github|supabase\.co|api\.anthropic|https?:\/\//i, f);
  }
  // The only dynamic import is the local bundle.
  const demo = readFileSync(new URL("../../public/js/demo.js", import.meta.url), "utf8");
  assert.deepEqual([...demo.matchAll(/import\(\s*"([^"]+)"/g)].map((m) => m[1]), ["./demo-engine.js"]);
});
