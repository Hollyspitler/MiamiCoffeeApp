// Example 3: what the browser client actually sends to Supabase Auth for each console sign-in flow (D8),
// observed with a fake fetch and the real @supabase/supabase-js. No network.
// Run: cd knowledge && node --test supabase-auth-engineer/examples/03-auth-flow-calls.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const URL_ = "https://abcdefghijklmnopqrst.supabase.co";
const PUBLISHABLE = "sb_publishable_example_not_a_real_key";
const CONSOLE = "https://menu.example.com/console/";
const RESET = "https://menu.example.com/console/reset/";

function makeClient(flowType = "pkce") {
  const calls = []; const store = new Map();
  const fetch = async (input, init = {}) => {
    const u = new URL(String(input));
    calls.push({ method: init.method ?? "GET", path: u.pathname, query: Object.fromEntries(u.searchParams),
                 body: init.body ? JSON.parse(init.body) : null, apikey: new Headers(init.headers).get("apikey") });
    // signUp with "Confirm email" on: a user and no session.
    if (u.pathname === "/auth/v1/signup") return Response.json({ id: "u1", email: "a@example.com", aud: "authenticated", role: "" });
    if (u.pathname === "/auth/v1/recover") return Response.json({});
    if (u.pathname === "/auth/v1/token") return Response.json({ error: "invalid_grant", error_description: "Invalid login credentials" }, { status: 400 });
    return Response.json({});
  };
  // Browser settings as the console would use them; memory storage stands in for localStorage.
  const supabase = createClient(URL_, PUBLISHABLE, {
    global: { fetch },
    auth: { flowType, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
            storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } },
  });
  return { supabase, calls, store };
}
const s256 = (v) => createHash("sha256").update(v).digest("base64url");
// supabase-js 2.120 keeps the PKCE verifier in storage under sb-<ref>-auth-token-code-verifier as
// "<verifier>" or "<verifier>/recovery" (observed, not documented: don't depend on it in app code).
const STORAGE_KEY = "sb-abcdefghijklmnopqrst-auth-token";
const verifier = (store) => JSON.parse(store.get(`${STORAGE_KEY}-code-verifier`)).split("/")[0];

test("signUp → POST /auth/v1/signup with PKCE challenge and redirect_to; no session until the email is confirmed", async () => {
  const { supabase, calls, store } = makeClient();
  const { data, error } = await supabase.auth.signUp({ email: "a@example.com", password: "long-enough-passphrase",
                                                        options: { emailRedirectTo: CONSOLE } });
  assert.equal(error, null); assert.equal(data.session, null);
  const c = calls[0];
  assert.equal(`${c.method} ${c.path}`, "POST /auth/v1/signup");
  assert.equal(c.query.redirect_to, CONSOLE);
  assert.equal(c.body.email, "a@example.com");
  assert.equal(c.body.code_challenge_method, "s256");
  assert.equal(c.body.code_challenge, s256(verifier(store)));
  assert.equal(c.apikey, PUBLISHABLE);
});

test("signInWithPassword → POST /auth/v1/token?grant_type=password; the error doesn't say which part was wrong", async () => {
  const { supabase, calls } = makeClient();
  const { error } = await supabase.auth.signInWithPassword({ email: "a@example.com", password: "nope" });
  assert.equal(`${calls[0].method} ${calls[0].path}`, "POST /auth/v1/token");
  assert.equal(calls[0].query.grant_type, "password");
  assert.deepEqual(Object.keys(calls[0].body).sort().filter((k) => k !== "gotrue_meta_security"), ["email", "password"]);
  assert.match(error.message, /Invalid login credentials/);
});

test("resetPasswordForEmail → POST /auth/v1/recover with redirect_to the reset page (+ PKCE challenge)", async () => {
  const { supabase, calls, store } = makeClient();
  const { error } = await supabase.auth.resetPasswordForEmail("a@example.com", { redirectTo: RESET });
  assert.equal(error, null);
  assert.equal(`${calls[0].method} ${calls[0].path}`, "POST /auth/v1/recover");
  assert.equal(calls[0].query.redirect_to, RESET);
  assert.equal(calls[0].body.code_challenge, s256(verifier(store)));
  // The verifier lives in this browser's storage: the reset link must be opened in the same browser.
});

test("signInWithOAuth google (PKCE) builds /auth/v1/authorize?provider=google&redirect_to=…&code_challenge=…", async () => {
  const { supabase, calls, store } = makeClient();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google",
    options: { redirectTo: CONSOLE, skipBrowserRedirect: true } });
  assert.equal(error, null);
  const u = new URL(data.url);
  assert.equal(u.origin + u.pathname, `${URL_}/auth/v1/authorize`);
  assert.equal(u.searchParams.get("provider"), "google");
  assert.equal(u.searchParams.get("redirect_to"), CONSOLE);
  assert.equal(u.searchParams.get("code_challenge_method"), "s256");
  assert.equal(u.searchParams.get("code_challenge"), s256(verifier(store)));
  assert.equal(calls.length, 0, "building the URL makes no request; the browser navigates to it");
});

test("without flowType: 'pkce' supabase-js uses the implicit flow (no code_challenge) — always set it", async () => {
  const { supabase } = makeClient("implicit");
  const { data } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: CONSOLE, skipBrowserRedirect: true } });
  assert.equal(new URL(data.url).searchParams.get("code_challenge"), null);
});

test("signOut() defaults to scope global; the console's Sign out button uses { scope: 'local' }", async () => {
  const { supabase, calls, store } = makeClient();
  // Pretend a session exists so signOut calls the server.
  const now = Math.floor(Date.now() / 1000);
  store.set(STORAGE_KEY, JSON.stringify({ access_token: "x.y.z", refresh_token: "r", expires_at: now + 3600,
    expires_in: 3600, token_type: "bearer", user: { id: "u1" } }));
  await supabase.auth.signOut({ scope: "local" });
  const c = calls.find((x) => x.path === "/auth/v1/logout");
  assert.equal(c?.query.scope, "local");
});
