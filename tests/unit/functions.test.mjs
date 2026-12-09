// Functions end to end with in-memory Blobs and fake GitHub, Claude and USDA. No network.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setup, request, login, sse, cookieOf, STAFF_PASSWORD, OWNER_PASSPHRASE } from "../helpers.mjs";
import { TINY_JPEG } from "../fakes.mjs";
import { updateProposal, getProposal } from "../../netlify/functions/_lib/proposals-store.mjs";
import staffAuth from "../../netlify/functions/staff-auth.mjs";
import staffSession from "../../netlify/functions/staff-session.mjs";
import availability from "../../netlify/functions/availability.mjs";
import agentsList from "../../netlify/functions/agents-list.mjs";
import chat from "../../netlify/functions/agents-chat.mjs";
import approve from "../../netlify/functions/agents-approve.mjs";
import proposals from "../../netlify/functions/agents-proposals.mjs";
import uploads from "../../netlify/functions/agents-uploads.mjs";
import nutrition from "../../netlify/functions/nutrition-estimate.mjs";
import { runJob } from "../../netlify/functions/agents-jobs.mjs";
import jobStatus from "../../netlify/functions/agents-job-status.mjs";

let env, staff, owner;
beforeEach(async () => {
  env = await setup();
  staff = (await login(staffAuth, STAFF_PASSWORD, "Ana")).cookie;
  owner = (await login(staffAuth, OWNER_PASSPHRASE, "Marta")).cookie;
});

async function propose(message = "Add an iced guava latte") {
  const res = await chat(request("/api/agents/chat", { method: "POST", cookie: staff, body: { agent: "menu-data-nutrition", message, history: [] } }));
  assert.equal(res.status, 200);
  const events = await sse(res);
  return { events, proposal: events.find((e) => e.event === "proposal")?.data };
}
const approveReq = (id, passphrase = OWNER_PASSPHRASE, cookie = owner) =>
  approve(request("/api/agents/approve", { method: "POST", cookie, body: { id, passphrase } }));
const writes = () => env.gh.calls.filter((c) => !c.startsWith("GET"));

test("login: staff and owner roles, wrong password, cross-origin refused", async () => {
  const s = await login(staffAuth, STAFF_PASSWORD);
  assert.equal((await s.res.json()).role, "staff");
  const o = await login(staffAuth, OWNER_PASSPHRASE);
  assert.equal((await o.res.json()).role, "owner");
  const bad = await login(staffAuth, "nope nope nope");
  assert.equal(bad.res.status, 401);
  assert.equal((await bad.res.json()).error, "That password didn't work.");
  const x = await staffAuth(request("/api/staff/login", { method: "POST", origin: "https://evil.test", body: { name: "a", password: STAFF_PASSWORD } }));
  assert.equal(x.status, 403);
  const me = await staffSession(request("/api/staff/me", { cookie: staff }));
  assert.deepEqual(await me.json(), { role: "staff", name: "Ana (staff)" });
  assert.equal((await staffSession(request("/api/staff/me"))).status, 401);
});

test("missing env vars give 503 naming only the variable", async () => {
  delete process.env.SESSION_SECRET;
  const res = await staffAuth(request("/api/staff/login", { method: "POST", body: { name: "a", password: "b" } }));
  assert.equal(res.status, 503);
  const text = await res.text();
  assert.match(text, /SESSION_SECRET/);
  assert.doesNotMatch(text, /scrypt\$/);
});

test("availability: public GET, staff POST needs same origin and a session", async () => {
  assert.deepEqual((await (await availability(request("/api/availability"))).json()).items, {});
  assert.equal((await availability(request("/api/availability", { method: "POST", body: { itemId: "cortadito", soldOut: true } }))).status, 401);
  assert.equal((await availability(request("/api/availability", { method: "POST", cookie: staff, origin: null, body: { itemId: "cortadito", soldOut: true } }))).status, 403);
  assert.equal((await availability(request("/api/availability", { method: "POST", cookie: staff, origin: "https://evil.test", body: { itemId: "cortadito", soldOut: true } }))).status, 403);
  assert.equal((await availability(request("/api/availability", { method: "POST", cookie: staff, body: { itemId: "ghost", soldOut: true } }))).status, 400);
  const ok = await availability(request("/api/availability", { method: "POST", cookie: staff, body: { itemId: "cortadito", soldOut: true } }));
  assert.equal((await ok.json()).items.cortadito.soldOut, true);
  const pub = await availability(request("/api/availability"));
  assert.equal((await pub.json()).items.cortadito.by, "Ana (staff)");
  await availability(request("/api/availability", { method: "POST", cookie: staff, body: { itemId: "cortadito", soldOut: false } }));
  assert.deepEqual((await (await availability(request("/api/availability"))).json()).items, {});
});

test("agent list never includes prompt bodies", async () => {
  const res = await agentsList(request("/api/agents", { cookie: staff }));
  const text = await res.text();
  const { agents } = JSON.parse(text);
  assert.equal(agents.length, 14);
  assert.ok(agents.every((a) => a.name && a.displayName && !("body" in a) && !("system" in a)));
  assert.doesNotMatch(text, /## Your personality/);
  assert.equal((await agentsList(request("/api/agents"))).status, 401);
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

test("staff can see proposals but cannot approve", async () => {
  const { proposal } = await propose();
  const list = await (await proposals(request("/api/agents/proposals", { cookie: staff }))).json();
  assert.equal(list.canApprove, false);
  assert.equal(list.proposals[0].id, proposal.id);
  const res = await approveReq(proposal.id, OWNER_PASSPHRASE, staff);
  assert.equal(res.status, 403);
  assert.equal(env.gh.commits.length, 0);
});

test("wrong passphrase: refused with zero GitHub calls", async () => {
  const { proposal } = await propose();
  env.gh.calls.length = 0;
  const res = await approveReq(proposal.id, "wrong passphrase words");
  assert.equal(res.status, 403);
  assert.equal(env.gh.calls.length, 0);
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
  assert.match(c.message, /Proposed-by-agent: menu-data-nutrition\nRequested-by: Ana \(staff\)\nApproved-by: owner via Agent Console\nProposal-id: /);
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
  const bad = await uploads(request("/api/agents/uploads", { method: "POST", cookie: staff, body: new TextEncoder().encode("<svg/>") }));
  assert.equal(bad.status, 400);
  const up = await uploads(request("/api/agents/uploads", { method: "POST", cookie: staff, body: new Uint8Array(TINY_JPEG), headers: { "x-image-width": "1", "x-image-height": "1" } }));
  assert.equal(up.status, 200);
  const { upload } = await up.json();
  assert.equal(upload.type, "image/jpeg");
  const preview = await uploads(request(`/api/agents/uploads/${upload.id}`, { cookie: staff }));
  assert.equal(preview.headers.get("content-type"), "image/jpeg");

  const res = await chat(request("/api/agents/chat", { method: "POST", cookie: staff, body: { agent: "menu-data-nutrition", message: "Add this photo to cold brew", history: [], uploadIds: [upload.id] } }));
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
  const res = await nutrition(request("/api/nutrition/estimate", { method: "POST", cookie: staff, body }));
  assert.equal(res.status, 200, await res.clone().text());
  const r = await res.json();
  assert.equal(r.estimate[0].calories, 70);
  assert.equal(r.proposal.agent, "menu-data-nutrition");
  assert.ok(r.proposal.review.items.some((l) => /Cortadito/.test(l.text)));
  const calls = env.fdc.calls;
  await nutrition(request("/api/nutrition/estimate", { method: "POST", cookie: staff, body }));
  assert.equal(env.fdc.calls, calls, "second lookup is served from the Blobs cache");
  assert.equal(writes().length, 0);
});

test("jobs: run once, status readable, a retry of a finished job does nothing", async () => {
  const id = randomUUID();
  const mk = () => request("/api/agents/jobs", { method: "POST", cookie: staff, body: { id, agent: "menu-data-nutrition", task: "Add an iced guava latte" } });
  const q = await (await jobStatus(request(`/api/agents/jobs/${id}`, { cookie: staff }))).json();
  assert.equal(q.status, "queued");
  await runJob(mk());
  const done = await (await jobStatus(request(`/api/agents/jobs/${id}`, { cookie: staff }))).json();
  assert.equal(done.status, "done");
  assert.equal(done.proposals.length, 1);
  const n = env.claude.requests.length;
  await runJob(mk());
  assert.equal(env.claude.requests.length, n, "not run twice");
  await runJob(request("/api/agents/jobs", { method: "POST", body: { id: randomUUID(), agent: "menu-data-nutrition", task: "x" } }));
  assert.equal(env.claude.requests.length, n, "no session → no run");
});

test("session cookie from login is the __Host- cookie", async () => {
  const { res } = await login(staffAuth, STAFF_PASSWORD);
  assert.match(cookieOf(res), /^__Host-mcc_session=/);
});
