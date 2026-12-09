// Example 2: the Function auth gate (lib/require-super-admin.mjs) with the REAL @supabase/supabase-js getClaims(),
// fully offline: an ES256 key pair from node:crypto, a JWKS and a PostgREST stand-in served by a fake fetch.
// Run: cd knowledge && node --test supabase-auth-engineer/examples/02-verify-token.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign, randomUUID } from "node:crypto";
import { makeAuth } from "./lib/require-super-admin.mjs";

const URL_ = "https://abcdefghijklmnopqrst.supabase.co";
const PUBLISHABLE = "sb_publishable_example_not_a_real_key";
const SITE = "https://menu.example.com";
const OWNER = randomUUID(), CUSTOMER = randomUUID();
const ROLES = { [OWNER]: "super_admin", [CUSTOMER]: "user" };

const keyPair = () => generateKeyPairSync("ec", { namedCurve: "P-256" });
const project = keyPair(), attacker = keyPair();
const JWKS = { keys: [{ ...project.publicKey.export({ format: "jwk" }), kid: "key-1", alg: "ES256", use: "sig" }] };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(claims, { key = project.privateKey, kid = "key-1", alg = "ES256" } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg, kid, typ: "JWT" });
  const p = b64({ iss: `${URL_}/auth/v1`, aud: "authenticated", role: "authenticated", iat: now, exp: now + 3600,
                  aal: "aal1", session_id: randomUUID(), is_anonymous: false, ...claims });
  const s = sign("sha256", Buffer.from(`${h}.${p}`), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${h}.${p}.${s}`;
}
const sub = (token) => JSON.parse(Buffer.from(token.split(".")[1], "base64url")).sub;

// Fake network: JWKS, Auth /user (fallback path: always 401 here) and PostgREST honouring "RLS" (only the caller's row).
let calls, jwksFetches = 0;
async function fakeFetch(input, init = {}) {
  const u = new URL(String(input)); const h = new Headers(init.headers);
  calls.push(`${init.method ?? "GET"} ${u.pathname}`);
  assert.equal(h.get("apikey"), PUBLISHABLE, "every call carries the publishable key");
  if (u.pathname === "/auth/v1/.well-known/jwks.json") { jwksFetches++; return Response.json(JWKS); }
  if (u.pathname === "/auth/v1/user") return Response.json({ code: 401, error_code: "bad_jwt" }, { status: 401 });
  if (u.pathname === "/rest/v1/profiles") {
    if (ROLES.down) return Response.json({ message: "upstream error" }, { status: 500 });
    const caller = sub(h.get("authorization").slice(7));
    assert.equal(u.searchParams.get("select"), "role"); // trust is fine here: the gate verified it first
    const wanted = u.searchParams.get("id")?.replace(/^eq\./, "");
    return Response.json(caller === wanted && ROLES[caller] ? [{ role: ROLES[caller] }] : []);
  }
  return new Response("not found", { status: 404 });
}

const auth = makeAuth({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, siteOrigin: SITE, fetch: fakeFetch });
const gate = auth.requireSuperAdmin;
const req = (token, { method = "POST", origin = SITE } = {}) =>
  new Request(`${SITE}/api/agents-chat`, { method, headers: { origin, ...(token ? { authorization: `Bearer ${token}` } : {}) } });
let last;
async function status(r, opts) { calls = []; last = await gate(r, opts); return last.ok ? 200 : last.response.status; }

test("valid super_admin token → 200, verified locally with the JWKS (no Auth server call)", async () => {
  assert.equal(await status(req(jwt({ sub: OWNER, email: "owner@example.com" }))), 200);
  assert.deepEqual(calls.filter((c) => c.includes("/auth/v1/user")), []);
  assert.ok(calls.includes("GET /rest/v1/profiles"));
});

test("JWKS is fetched once per warm Function instance, then served from supabase-js's in-memory cache", async () => {
  // auth-js keeps the JWKS in a module-level cache keyed by project (10-minute TTL), shared by every client
  // in the process, so even a second gate instance reuses it.
  const fresh = makeAuth({ supabaseUrl: URL_, publishableKey: PUBLISHABLE, siteOrigin: SITE, fetch: fakeFetch }).requireSuperAdmin;
  for (let i = 0; i < 3; i++) assert.equal((await fresh(req(jwt({ sub: OWNER })))).ok, true);
  assert.equal(jwksFetches, 1);
});

test("expired token → 401", async () => {
  const past = Math.floor(Date.now() / 1000) - 60;
  assert.equal(await status(req(jwt({ sub: OWNER, exp: past }))), 401);
});

test("wrong signature or unknown kid → 401 (unknown kid falls back to GET /auth/v1/user, which rejects it)", async () => {
  assert.equal(await status(req(jwt({ sub: OWNER }, { key: attacker.privateKey }))), 401);
  assert.equal(await status(req(jwt({ sub: OWNER }, { key: attacker.privateKey, kid: "evil" }))), 401);
  assert.ok(calls.includes("GET /auth/v1/user"));
  // A legacy HS256 token (or a project still on the JWT secret: empty JWKS) is never checked locally:
  // getClaims() asks the Auth server on every request.
  assert.equal(await status(req(jwt({ sub: OWNER }, { alg: "HS256" }))), 401);
  assert.deepEqual(calls.filter((c) => c.startsWith("GET /auth")), ["GET /auth/v1/user"]);
  const t = jwt({ sub: OWNER }); const [h, , s] = t.split(".");
  const forged = `${h}.${b64({ ...JSON.parse(Buffer.from(t.split(".")[1], "base64url")), sub: OWNER, exp: 9999999999 })}.${s}`;
  assert.equal(await status(req(forged)), 401);
});

test("wrong issuer/audience, anonymous user, missing or malformed header → 401", async () => {
  assert.equal(await status(req(jwt({ sub: OWNER, iss: "https://other.supabase.co/auth/v1" }))), 401);
  assert.equal(await status(req(jwt({ sub: OWNER, aud: "something-else" }))), 401);
  assert.equal(await status(req(jwt({ sub: OWNER, is_anonymous: true }))), 401);
  assert.equal(await status(req(null)), 401);
  assert.equal(await status(new Request(`${SITE}/api/x`, { method: "POST", headers: { origin: SITE, authorization: "Basic abc" } })), 401);
});

test("valid token but role 'user' (or no profile row) → 403", async () => {
  assert.equal(await status(req(jwt({ sub: CUSTOMER }))), 403);
  assert.equal(await status(req(jwt({ sub: randomUUID() }))), 403);
  // A role claim in user_metadata changes nothing: the role comes from the table.
  assert.equal(await status(req(jwt({ sub: CUSTOMER, user_metadata: { role: "super_admin" } }))), 403);
});

test("cross-origin POST → 403 before any token work; GET needs no Origin", async () => {
  assert.equal(await status(req(jwt({ sub: OWNER }), { origin: "https://evil.example" })), 403);
  assert.deepEqual(calls, []);
  assert.equal(await status(req(jwt({ sub: OWNER }), { method: "GET", origin: null })), 200);
});

test("role lookup failure → 503 (fail closed)", async () => {
  ROLES.down = true;
  try { assert.equal(await status(req(jwt({ sub: OWNER }))), 503); } finally { delete ROLES.down; }
});

test("D11 (proposed): Approve requires aal2", async () => {
  assert.equal(await status(req(jwt({ sub: OWNER, aal: "aal1" })), { aal2: true }), 403);
  assert.equal(await status(req(jwt({ sub: OWNER, aal: "aal2" })), { aal2: true }), 200);
});

test("error bodies and headers follow docs/03 (codes, WWW-Authenticate on 401, no-store)", async () => {
  await status(req(null));
  assert.equal(last.code, "auth_required");
  assert.equal(last.response.headers.get("www-authenticate"), "Bearer");
  assert.equal(last.response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await last.response.json(), { error: "Please sign in again.", code: "auth_required" });
  await status(req(jwt({ sub: CUSTOMER }))); assert.equal(last.code, "not_super_admin");
  await status(req(jwt({ sub: OWNER }), { origin: "https://evil.example" })); assert.equal(last.code, "cross_origin");
  await status(req(jwt({ sub: OWNER })), { aal2: true }); assert.equal(last.code, "mfa_required");
  ROLES.down = true;
  try { await status(req(jwt({ sub: OWNER }))); assert.equal(last.code, "auth_unavailable"); } finally { delete ROLES.down; }
});

test("Supabase unreachable during verification → 503 auth_unavailable (never 200, never open)", async () => {
  const down = makeAuth({ supabaseUrl: "https://zzzzzzzzzzzzzzzzzzzz.supabase.co", publishableKey: PUBLISHABLE, siteOrigin: SITE,
    fetch: async () => { throw new TypeError("fetch failed"); } });
  const a = await down.requireSuperAdmin(req(jwt({ sub: OWNER, iss: "https://zzzzzzzzzzzzzzzzzzzz.supabase.co/auth/v1" })));
  assert.equal(a.response.status, 503);
  assert.equal(a.code, "auth_unavailable");
});

test("GET /api/me path: requireUser returns the role instead of refusing", async () => {
  const a = await auth.requireUser(req(jwt({ sub: CUSTOMER, email: "c@example.com" }), { method: "GET" }));
  assert.deepEqual(a.user, { userId: CUSTOMER, email: "c@example.com", role: "user", aal: "aal1" });
});

test("the gate never references a Supabase secret key", () => {
  const src = readFileSync(new URL("./lib/require-super-admin.mjs", import.meta.url), "utf8");
  for (const bad of [/sb_secret_/i, /service_?role/i, /SECRET_KEY/i, /SUPABASE_JWT_SECRET/i, /auth\.admin/])
    assert.doesNotMatch(src, bad);
});
