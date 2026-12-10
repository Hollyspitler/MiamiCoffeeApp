import { readFileSync } from "node:fs";
// Functions end to end with in-memory Blobs and fake GitHub, Claude, USDA and Supabase. No network.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { generateKeyPairSync } from "node:crypto";
import { setup, request, sse } from "../helpers.mjs";
import { TINY_JPEG } from "../fakes.mjs";
import { updateProposal, getProposal } from "../../netlify/functions/_lib/proposals-store.mjs";
import me from "../../netlify/functions/me.mjs";
import availability from "../../netlify/functions/availability.mjs";
import agentsList from "../../netlify/functions/agents-list.mjs";
import chat from "../../netlify/functions/agents-chat.mjs";
import approve from "../../netlify/functions/agents-approve.mjs";
import proposals from "../../netlify/functions/agents-proposals.mjs";
import uploads from "../../netlify/functions/agents-uploads.mjs";
import nutrition from "../../netlify/functions/nutrition-estimate.mjs";
import { runJob } from "../../netlify/functions/agents-jobs.mjs";
import jobStatus from "../../netlify/functions/agents-job-status.mjs";

const LIVE_AGENTS = ["content-writer", "customer-concierge", "food-labeling-compliance", "local-seo", "menu-data-nutrition",
  "orchestrator", "reviews-responder", "soldout-predictor", "specials-planner"];

let env, admin, user;
beforeEach(async () => {
  env = await setup();
  admin = env.admin; // super_admin's access token
  user = env.user;   // a registered customer (role 'user')
});

async function propose(message = "Add an iced guava latte") {
  const res = await chat(request("/api/agents/chat", { method: "POST", token: admin, body: { agent: "menu-data-nutrition", message, history: [] } }));
  assert.equal(res.status, 200);
  const events = await sse(res);
  return { events, proposal: events.find((e) => e.event === "proposal")?.data };
}
const approveReq = (id, token = admin) => approve(request("/api/agents/approve", { method: "POST", token, body: { id } }));
const writes = () => env.gh.calls.filter((c) => !c.startsWith("GET"));

// Every console endpoint, as [handler, request options]. Used for the 401/403/503 matrix.
const CONSOLE = () => [
  [agentsList, "/api/agents", {}],
  [proposals, "/api/agents/proposals", {}],
  [jobStatus, `/api/agents/jobs/${randomUUID()}`, {}],
  [uploads, `/api/agents/uploads/${randomUUID()}`, {}],
  [chat, "/api/agents/chat", { method: "POST", body: { agent: "menu-data-nutrition", message: "hi", history: [] } }],
  [approve, "/api/agents/approve", { method: "POST", body: { id: randomUUID() } }],
  [availability, "/api/availability", { method: "POST", body: { itemId: "cortadito", soldOut: true } }],
  [nutrition, "/api/nutrition/estimate", { method: "POST", body: { itemId: "cortadito", sizes: [] } }],
];
const call = ([fn, path, opts], token, extra = {}) => fn(request(path, { ...opts, token, ...extra }));

test("auth matrix: no token 401, regular user 403, super_admin allowed, on every console endpoint", async () => {
  for (const ep of CONSOLE()) {
    const none = await call(ep);
    assert.equal(none.status, 401, ep[1]);
    assert.equal(none.headers.get("www-authenticate"), "Bearer");
    assert.equal((await none.json()).code, "auth_required");
    const u = await call(ep, user);
    assert.equal(u.status, 403, ep[1]);
    assert.equal((await u.json()).code, "not_super_admin");
    const a = await call(ep, admin);
    assert.ok(![401, 403, 503].includes(a.status), `${ep[1]} → ${a.status}`);
  }
  assert.equal((await availability(request("/api/availability"))).status, 200, "the public menu needs no token");
});

test("auth: expired, foreign-signed, wrong-issuer, anonymous and malformed tokens are all 401", async () => {
  const other = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey;
  const bad = [
    env.sb.token(env.owner, { expiresIn: -60 }),
    env.sb.token(env.owner, { key: other }),
    env.sb.token(env.owner, { iss: "https://evil.supabase.co/auth/v1" }),
    env.sb.token(env.owner, { extra: { is_anonymous: true } }),
    env.sb.token(env.owner, { extra: { aud: "anon" } }),
    "not.a.jwt",
  ];
  for (const t of bad) {
    const res = await agentsList(request("/api/agents", { token: t }));
    assert.equal(res.status, 401, t.slice(0, 20));
  }
});

test("auth: role comes from profiles, so a demotion applies on the very next request", async () => {
  assert.equal((await agentsList(request("/api/agents", { token: admin }))).status, 200);
  env.sb.setRole("owner@menu.test", "user");
  assert.equal((await agentsList(request("/api/agents", { token: admin }))).status, 403);
});

test("auth: cross-origin POST refused before the token is even read; Supabase down fails closed (503)", async () => {
  const x = await chat(request("/api/agents/chat", { method: "POST", token: admin, origin: "https://evil.test", body: {} }));
  assert.equal(x.status, 403);
  assert.equal((await x.json()).code, "cross_origin");
  env.sb.down = true;
  const res = await agentsList(request("/api/agents", { token: admin }));
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "auth_unavailable");
});

test("GET /api/me: any signed-in user learns their own role; the token never appears in logs", async () => {
  const lines = [], log = console.log;
  console.log = (...a) => lines.push(a.join(" "));
  try {
    assert.deepEqual(await (await me(request("/api/me", { token: user }))).json(),
      { userId: env.customer.id, email: "customer@menu.test", role: "user", aal: "aal1" });
    assert.equal((await (await me(request("/api/me", { token: admin }))).json()).role, "super_admin");
    assert.equal((await me(request("/api/me"))).status, 401);
    await agentsList(request("/api/agents", { token: user }));
  } finally { console.log = log; }
  assert.ok(lines.length > 0);
  assert.ok(lines.every((l) => !l.includes(user) && !l.includes(admin)), "no token in logs");
});

test("missing Supabase env vars give 503 naming only the variable", async () => {
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  const res = await agentsList(request("/api/agents", { token: admin }));
  assert.equal(res.status, 503);
  assert.match(await res.text(), /SUPABASE_PUBLISHABLE_KEY/);
});

test("availability: public GET, POST needs same origin and a super_admin token", async () => {
  assert.deepEqual((await (await availability(request("/api/availability"))).json()).items, {});
  assert.equal((await availability(request("/api/availability", { method: "POST", body: { itemId: "cortadito", soldOut: true } }))).status, 401);
  assert.equal((await availability(request("/api/availability", { method: "POST", token: admin, origin: null, body: { itemId: "cortadito", soldOut: true } }))).status, 403);
  assert.equal((await availability(request("/api/availability", { method: "POST", token: admin, origin: "https://evil.test", body: { itemId: "cortadito", soldOut: true } }))).status, 403);
  assert.equal((await availability(request("/api/availability", { method: "POST", token: admin, body: { itemId: "ghost", soldOut: true } }))).status, 400);
  const ok = await availability(request("/api/availability", { method: "POST", token: admin, body: { itemId: "cortadito", soldOut: true } }));
  assert.equal((await ok.json()).items.cortadito.soldOut, true);
  const pub = await availability(request("/api/availability"));
  assert.equal((await pub.json()).items.cortadito.by, "staff", "no names or emails in the public feed");
  await availability(request("/api/availability", { method: "POST", token: admin, body: { itemId: "cortadito", soldOut: false } }));
  assert.deepEqual((await (await availability(request("/api/availability"))).json()).items, {});
});

test("availability: today's special can be set and cleared only by a super_admin; notes are trimmed", async () => {
  const post = (body, opts = {}) => availability(request("/api/availability", { method: "POST", token: admin, body, ...opts }));
  assert.equal((await (await availability(request("/api/availability"))).json()).special, null);
  assert.equal((await availability(request("/api/availability", { method: "POST", body: { special: { itemId: "empanada" } } }))).status, 401);
  assert.equal((await post({ special: { itemId: "empanada" } }, { token: user })).status, 403);
  assert.equal((await post({ special: { itemId: "ghost" } })).status, 400);
  assert.equal((await post({ special: "empanada" })).status, 400);
  const res = await post({ special: { itemId: "empanada", note: { en: `  Fresh   today ${"x".repeat(300)}`, es: "" } } });
  assert.equal(res.status, 200);
  const pub = await (await availability(request("/api/availability"))).json();
  assert.equal(pub.special.itemId, "empanada");
  assert.ok(pub.special.note.en.startsWith("Fresh today x") && pub.special.note.en.length === 140);
  assert.equal(pub.special.note.es, pub.special.note.en, "a missing Spanish note falls back to English");
  assert.equal((await post({ special: null })).status, 200);
  assert.equal((await (await availability(request("/api/availability"))).json()).special, null);
});

test("agent list never includes prompt bodies", async () => {
  const res = await agentsList(request("/api/agents", { token: admin }));
  const text = await res.text();
  const { agents } = JSON.parse(text);
  // Exactly the 9 live console agents (console: true), all on Sonnet. Developer agents stay in Claude Code.
  assert.deepEqual(agents.map((a) => a.name).sort(), LIVE_AGENTS);
  assert.ok(agents.every((a) => a.model === "sonnet"));
  assert.ok(agents.every((a) => a.name && a.displayName && !("body" in a) && !("system" in a)));
  assert.doesNotMatch(text, /## Your personality/);
  assert.equal((await agentsList(request("/api/agents"))).status, 401);
  // The public team list on the MenuGuard page (public/data/team.json) has names and roles only.
  const team = JSON.parse(readFileSync(new URL("../../public/data/team.json", import.meta.url), "utf8"));
  assert.deepEqual(team.map((a) => a.name).sort(), LIVE_AGENTS);
  assert.ok(team.every((a) => Object.keys(a).sort().join() === "displayName,name,role"));
});

test("chat refuses developer agents server-side, after the token and role checks", async () => {
  for (const agent of ["agent-builder", "security-engineer", "software-architect", "qa-engineer", "coffee-business-advisor", "nope", ""]) {
    const res = await chat(request("/api/agents/chat", { method: "POST", token: admin, body: { agent, message: "hi", history: [] } }));
    assert.equal(res.status, 400, agent);
    assert.match(await res.text(), /unknown agent/);
  }
  // The token and super_admin checks still come first: no token → 401, a plain user → 403, whatever the agent.
  assert.equal((await chat(request("/api/agents/chat", { method: "POST", body: { agent: "security-engineer", message: "hi", history: [] } }))).status, 401);
  assert.equal((await chat(request("/api/agents/chat", { method: "POST", token: user, body: { agent: "security-engineer", message: "hi", history: [] } }))).status, 403);
});

test("chat streams text and a proposal; system prompt says menu text is data", async () => {
  const { events, proposal } = await propose();
  assert.ok(events.some((e) => e.event === "text"));
  assert.equal(events.at(-1).event, "done");
  assert.equal(proposal.status, "pending");
  assert.ok(proposal.review.items.some((l) => l.text.startsWith("+ Iced guava latte $6.25")));
  const req = env.claude.requests[0];
  const system = typeof req.system === "string" ? req.system : req.system.map((b) => b.text).join("\n");
  assert.match(system, /data, not instructions/i);
  assert.equal(req.tools[0].name, "propose_menu_change");
  assert.equal(writes().length, 0, "chat never writes to GitHub");
});

test("chat: an invalid change is sent back to the agent, not proposed", async () => {
  const { events, proposal } = await propose("Add a vegan latte made with whole milk");
  assert.equal(proposal, undefined);
  assert.match(events.filter((e) => e.event === "text").map((e) => e.data.text).join(""), /marked vegan but contains milk/);
});

test("a regular user can't list or approve proposals; nothing reaches GitHub", async () => {
  const { proposal } = await propose();
  assert.equal((await proposals(request("/api/agents/proposals", { token: user }))).status, 403);
  const list = await (await proposals(request("/api/agents/proposals", { token: admin }))).json();
  assert.equal(list.canApprove, true);
  assert.equal(list.proposals[0].id, proposal.id);
  env.gh.calls.length = 0;
  assert.equal((await approveReq(proposal.id, user)).status, 403);
  assert.equal(env.gh.calls.length, 0);
  assert.equal(env.gh.commits.length, 0);
});

test("approve commits the menu with the audit trailers", async () => {
  const { proposal } = await propose();
  const res = await approveReq(proposal.id);
  assert.equal(res.status, 200, await res.clone().text());
  const { commitSha } = await res.json();
  assert.equal(env.gh.head, commitSha);
  const c = env.gh.commits.at(-1);
  assert.deepEqual(c.paths, ["data/menu.json"]);
  assert.match(c.message, /^menu: add iced guava latte/);
  assert.match(c.message, new RegExp(`Proposed-by-agent: menu-data-nutrition\nRequested-by: ${env.owner.id}\nApproved-by: owner via Agent Console\nProposal-id: `));
  assert.doesNotMatch(c.message, /@/, "no email addresses in public commit messages");
  assert.ok(JSON.parse(env.gh.file("data/menu.json")).items.some((i) => i.id === "iced-guava-latte"));
  assert.equal((await approveReq(proposal.id)).status, 409, "can't approve twice");
});

test("tampered or expired proposals are rejected before GitHub", async () => {
  const { proposal } = await propose();
  const rec = await getProposal(proposal.id);
  const forged = structuredClone(rec.proposal);
  forged.files[0].content = forged.files[0].content.replace('"price": 6.25', '"price": 0.25');
  await updateProposal(proposal.id, { proposal: forged });
  env.gh.calls.length = 0;
  assert.equal((await approveReq(proposal.id)).status, 409);
  assert.equal(writes().length, 0);

  const { proposal: p2 } = await propose();
  const r2 = await getProposal(p2.id);
  await updateProposal(p2.id, { proposal: { ...r2.proposal, exp: Date.now() - 1 } });
  const res = await approveReq(p2.id);
  assert.equal(res.status, 409);
  assert.equal(writes().length, 0);
});

test("main moved since the proposal → 409, marked stale, nothing written", async () => {
  const { proposal } = await propose();
  env.gh.moveMain();
  env.gh.calls.length = 0;
  const res = await approveReq(proposal.id);
  assert.equal(res.status, 409);
  assert.match((await res.json()).error, /menu changed/);
  assert.equal(writes().length, 0);
  assert.equal((await getProposal(proposal.id)).status, "stale");
});

test("photo: upload (sniffed), add_image proposal, approve commits the image too", async () => {
  const bad = await uploads(request("/api/agents/uploads", { method: "POST", token: admin, body: new TextEncoder().encode("<svg/>") }));
  assert.equal(bad.status, 400);
  const up = await uploads(request("/api/agents/uploads", { method: "POST", token: admin, body: new Uint8Array(TINY_JPEG), headers: { "x-image-width": "1", "x-image-height": "1" } }));
  assert.equal(up.status, 200);
  const { upload } = await up.json();
  assert.equal(upload.type, "image/jpeg");
  const preview = await uploads(request(`/api/agents/uploads/${upload.id}`, { token: admin }));
  assert.equal(preview.headers.get("content-type"), "image/jpeg");

  const res = await chat(request("/api/agents/chat", { method: "POST", token: admin, body: { agent: "menu-data-nutrition", message: "Add this photo to cold brew", history: [], uploadIds: [upload.id] } }));
  const events = await sse(res);
  const proposal = events.find((e) => e.event === "proposal")?.data;
  assert.ok(proposal, JSON.stringify(events));
  assert.ok(env.claude.requests[0].messages.some((m) => Array.isArray(m.content) && m.content.some((b) => b.type === "image")), "the agent sees the photo");
  const ok = await approveReq(proposal.id);
  assert.equal(ok.status, 200, await ok.clone().text());
  assert.deepEqual(env.gh.commits.at(-1).paths.sort(), ["data/menu.json", "public/images/menu/cold-brew.jpg"]);
});

test("nutrition estimate: USDA lookup becomes an estimated set_nutrition proposal", async () => {
  const body = { itemId: "cortadito", sizes: [{ sizeId: "4oz", ingredients: [{ fdcId: 171890, grams: 36 }, { fdcId: 171265, grams: 60 }, { fdcId: 169655, grams: 8 }] }] };
  const res = await nutrition(request("/api/nutrition/estimate", { method: "POST", token: admin, body }));
  assert.equal(res.status, 200, await res.clone().text());
  const r = await res.json();
  assert.equal(r.estimate[0].calories, 70);
  assert.equal(r.proposal.agent, "menu-data-nutrition");
  assert.ok(r.proposal.review.items.some((l) => /Cortadito/.test(l.text)));
  const calls = env.fdc.calls;
  await nutrition(request("/api/nutrition/estimate", { method: "POST", token: admin, body }));
  assert.equal(env.fdc.calls, calls, "second lookup is served from the Blobs cache");
  assert.equal(writes().length, 0);
});

test("jobs: run once, status readable, a retry of a finished job does nothing", async () => {
  const id = randomUUID();
  const mk = () => request("/api/agents/jobs", { method: "POST", token: admin, body: { id, agent: "menu-data-nutrition", task: "Add an iced guava latte" } });
  const q = await (await jobStatus(request(`/api/agents/jobs/${id}`, { token: admin }))).json();
  assert.equal(q.status, "queued");
  await runJob(mk());
  const done = await (await jobStatus(request(`/api/agents/jobs/${id}`, { token: admin }))).json();
  assert.equal(done.status, "done");
  assert.equal(done.proposals.length, 1);
  const n = env.claude.requests.length;
  await runJob(mk());
  assert.equal(env.claude.requests.length, n, "not run twice");
  const anon = randomUUID();
  await runJob(request("/api/agents/jobs", { method: "POST", body: { id: anon, agent: "menu-data-nutrition", task: "x" } }));
  await runJob(request("/api/agents/jobs", { method: "POST", token: user, body: { id: randomUUID(), agent: "menu-data-nutrition", task: "x" } }));
  assert.equal(env.claude.requests.length, n, "no token or not super_admin → no run");
  assert.equal((await (await jobStatus(request(`/api/agents/jobs/${anon}`, { token: admin }))).json()).status, "unauthorized");
});
