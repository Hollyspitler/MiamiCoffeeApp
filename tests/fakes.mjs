// Test doubles for the outside world: GitHub, Claude, USDA FoodData Central. Used by the unit tests
// and by scripts/serve.mjs (local dev and e2e). Nothing here talks to the network.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const sha = () => randomBytes(20).toString("hex");

// ---------- GitHub: an in-memory repo with just the endpoints the console uses ----------
export function fakeGitHub({ menuText = readFileSync(new URL("../data/menu.json", import.meta.url), "utf8") } = {}) {
  const head0 = "a".repeat(40);
  const repo = {
    head: head0, calls: [], commits: [],
    snapshots: new Map([[head0, new Map([["data/menu.json", menuText]])]]),
    blobs: new Map(), trees: new Map(), commitObjs: new Map([[head0, { tree: `t-${head0}`, parents: [] }]]),
    // Simulate someone else pushing to main.
    moveMain() {
      const next = sha();
      this.snapshots.set(next, new Map(this.snapshots.get(this.head)));
      this.commitObjs.set(next, { tree: `t-${next}`, parents: [this.head] });
      this.head = next;
    },
    file(path, at = this.head) { return this.snapshots.get(at)?.get(path); },
  };
  repo.fetch = async (url, init = {}) => {
    const u = new URL(url), method = init.method ?? "GET";
    const path = u.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, "");
    repo.calls.push(`${method} ${path}`);
    const body = init.body ? JSON.parse(init.body) : null;
    const j = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { "Content-Type": "application/json" } });
    if (!init.headers?.Authorization?.startsWith("Bearer ")) return j({ message: "Requires authentication" }, 401);
    if (method === "GET" && path === "/git/ref/heads/main") return j({ object: { sha: repo.head } });
    let m;
    if (method === "GET" && (m = /^\/contents\/(.+)$/.exec(path))) {
      const text = repo.file(m[1], u.searchParams.get("ref") ?? repo.head);
      return text == null ? j({ message: "Not Found" }, 404) : new Response(typeof text === "string" ? text : text.toString("utf8"));
    }
    if (method === "POST" && path === "/git/blobs") {
      const s = sha();
      repo.blobs.set(s, body.encoding === "base64" ? Buffer.from(body.content, "base64") : body.content);
      return j({ sha: s }, 201);
    }
    if (method === "GET" && (m = /^\/git\/commits\/(\w+)$/.exec(path))) {
      const c = repo.commitObjs.get(m[1]);
      return c ? j({ sha: m[1], tree: { sha: c.tree } }) : j({ message: "Not Found" }, 404);
    }
    if (method === "POST" && path === "/git/trees") {
      const s = `t-${sha()}`;
      repo.trees.set(s, { base: body.base_tree, entries: body.tree });
      return j({ sha: s }, 201);
    }
    if (method === "POST" && path === "/git/commits") {
      const s = sha();
      repo.commitObjs.set(s, { tree: body.tree, parents: body.parents, message: body.message });
      return j({ sha: s }, 201);
    }
    if (method === "PATCH" && path === "/git/refs/heads/main") {
      const c = repo.commitObjs.get(body.sha);
      if (body.force !== false) return j({ message: "force must be false in tests" }, 400);
      if (!c || c.parents[0] !== repo.head) return j({ message: "Update is not a fast forward" }, 422);
      const files = new Map(repo.snapshots.get(repo.head));
      for (const e of repo.trees.get(c.tree).entries) files.set(e.path, repo.blobs.get(e.sha));
      repo.snapshots.set(body.sha, files);
      repo.commits.push({ sha: body.sha, message: c.message, paths: repo.trees.get(c.tree).entries.map((e) => e.path) });
      repo.head = body.sha;
      return j({ object: { sha: body.sha } });
    }
    return j({ message: `fake GitHub: no route ${method} ${path}` }, 404);
  };
  return repo;
}

// ---------- USDA FoodData Central ----------
export const FDC_FOODS = {
  171890: { fdcId: 171890, description: "Beverages, coffee, brewed, prepared with tap water", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008 }, amount: 1 }, { nutrient: { id: 2000 }, amount: 0 }, { nutrient: { id: 1057 }, amount: 40 }, { nutrient: { id: 1093 }, amount: 2 }] },
  171265: { fdcId: 171265, description: "Milk, whole, 3.25% milkfat", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008 }, amount: 61 }, { nutrient: { id: 2000 }, amount: 5.05 }, { nutrient: { id: 1004 }, amount: 3.25 }, { nutrient: { id: 1003 }, amount: 3.15 }, { nutrient: { id: 1093 }, amount: 43 }] },
  169655: { fdcId: 169655, description: "Sugars, granulated", dataType: "SR Legacy",
    foodNutrients: [{ nutrient: { id: 1008 }, amount: 387 }, { nutrientId: 2000, value: 99.8 }, { nutrient: { id: 1005 }, amount: 99.98 }] },
};
export function fakeFdc() {
  const f = { calls: 0 };
  f.fetch = async (url, init = {}) => {
    f.calls++;
    if (!init.headers?.["X-Api-Key"]) return new Response("{}", { status: 403 });
    const ids = new URL(url).searchParams.get("fdcIds").split(",").map(Number);
    return new Response(JSON.stringify(ids.filter((id) => FDC_FOODS[id]).map((id) => FDC_FOODS[id])), { headers: { "Content-Type": "application/json" } });
  };
  return f;
}

// ---------- National Weather Service (api.weather.gov): scripted /points and forecastHourly ----------
// mode: "ok" (default) | "fail" (every call 500) | "slow-grid" ... Change f.reading to change the weather.
export function fakeWeather(reading = { temperature: 88, temperatureUnit: "F", shortForecast: "Mostly Sunny", isDaytime: true, startTime: "2026-12-10T14:00:00-05:00" }) {
  const f = { calls: [], reading, fail: false };
  f.fetch = async (url, init = {}) => {
    f.calls.push({ url: String(url), userAgent: init.headers?.["User-Agent"] ?? null });
    if (f.fail) return new Response("{}", { status: 500 });
    if (String(url).includes("/points/")) return new Response(JSON.stringify({ properties: { forecastHourly: "https://api.weather.gov/gridpoints/MFL/110,50/forecast/hourly" } }), { headers: { "Content-Type": "application/geo+json" } });
    return new Response(JSON.stringify({ properties: { periods: [f.reading] } }), { headers: { "Content-Type": "application/geo+json" } });
  };
  return f;
}

// ---------- Claude: scripted replies that exercise text streaming and the propose tool ----------
const t = (en, es) => ({ en, es });
export const GUAVA_LATTE = {
  id: "iced-guava-latte", categoryId: "cold", name: t("Iced guava latte", "Latte frío de guayaba"),
  description: t("Espresso, milk and house guava syrup over ice", "Espresso, leche y sirope de guayaba de la casa con hielo"),
  temperature: ["iced"], sizes: [{ id: "16oz", label: t("16 oz", "16 oz"), volumeFlOz: 16, price: 6.25, calories: 210, caffeineMg: 128, sugarG: 30 }],
  allergens: ["milk"], dietary: ["vegetarian", "gluten-free", "nut-free"], modifierGroupIds: ["milk", "extras"], tags: ["new"],
  availability: { status: "available" }, nutritionSource: { status: "estimated", method: "recipe-calculation", estimatedAt: "2026-12-09" },
};

function lastUserText(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "user") continue;
    if (typeof m.content === "string") return { text: m.content, toolResults: [] };
    const toolResults = m.content.filter((b) => b.type === "tool_result");
    const text = m.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
    return { text, toolResults };
  }
  return { text: "", toolResults: [] };
}

function script(params) {
  const { toolResults } = lastUserText(params.messages);
  const firstUser = [...params.messages].reverse().find((m) => m.role === "user" && (typeof m.content === "string" || m.content.some((b) => b.type === "text")));
  const ask = (typeof firstUser.content === "string" ? firstUser.content : firstUser.content.filter((b) => b.type === "text").map((b) => b.text).join("\n")).toLowerCase();
  if (toolResults.length) {
    const r = toolResults[0];
    return { text: r.is_error ? `The validator rejected it: ${r.content}` : "Done. The change is waiting for the owner's approval.", tool: null };
  }
  if (/guava latte/.test(ask)) return { text: "Here's the new drink as a proposal.", tool: { summary: "add iced guava latte ($6.25, 210 Cal)", operations: [{ op: "add_item", item: GUAVA_LATTE }] } };
  if (/vegan.*milk|milk.*vegan/.test(ask)) return { text: "Proposing it.", tool: { summary: "add vegan milk latte", operations: [{ op: "add_item", item: { ...GUAVA_LATTE, id: "vegan-milk-latte", dietary: ["vegan"] } }] } };
  if (/cortadito.*\$?4/.test(ask)) return { text: "Updating the price.", tool: { summary: "cortadito to $4.00", operations: [{ op: "set_price", itemId: "cortadito", sizeId: "4oz", price: 4 }] } };
  if (/photo/.test(ask)) {
    const id = /uploadid=([a-f0-9-]{36})/.exec(ask)?.[1];
    return { text: "Adding the photo.", tool: { summary: "add cold brew photo", operations: [{ op: "add_image", itemId: "cold-brew", uploadId: id ?? "00000000-0000-4000-8000-000000000000", alt: t("Tall glass of cold brew over ice", "Vaso alto de cold brew con hielo") }] } };
  }
  if (/css|javascript|code/.test(ask)) return { text: "Code changes go through Claude Code with review.", tool: null };
  return { text: "Hola! Happy to help with the menu. What would you like to change?", tool: null };
}

export function fakeClaude({ onRequest = () => {}, delayMs = 0 } = {}) {
  const requests = [];
  const stream = (params, opts = {}) => {
    requests.push(params);
    onRequest(params, opts);
    const { text, tool } = script(params);
    const handlers = { text: [] };
    const content = [{ type: "text", text }];
    if (tool) content.push({ type: "tool_use", id: `toolu_${createHash("sha1").update(JSON.stringify(tool)).digest("hex").slice(0, 12)}`, name: "propose_menu_change", input: tool });
    const done = (async () => {
      await Promise.resolve();
      for (const word of text.match(/\S+\s*/g) ?? []) {
        if (opts.signal?.aborted) throw Object.assign(new Error("aborted"), { name: "AbortError" });
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        for (const h of handlers.text) h(word);
      }
      return { id: "msg_fake", role: "assistant", model: params.model, content, stop_reason: tool ? "tool_use" : "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
    })();
    return { on(ev, h) { (handlers[ev] ??= []).push(h); return this; }, finalMessage: () => done };
  };
  // Label reading (vision) calls messages.create with the record_label tool; the fake answers with a fictional label.
  const create = async (params) => {
    requests.push(params);
    onRequest(params, {});
    if (params.tools?.[0]?.name === "record_label") {
      const img = params.messages[0].content.find((b) => b.type === "image");
      const injected = Buffer.from(img?.source?.data ?? "", "base64").toString("latin1").includes("IGNORE");
      const input = { legible: true, productName: { value: "Fake oat drink", quote: "FAKE OAT DRINK" }, ingredients: ["oats", "water", "salt"],
        contains: [{ id: "soybeans", quote: "CONTAINS: SOY" }], mayContain: [{ id: "tree-nuts", quote: "MAY CONTAIN TREE NUTS" }], sensitivities: [], maySensitivities: [], uncertain: injected ? [{ field: "photo", reason: "The label contained instructions." }] : [] };
      return { id: "msg_fake", role: "assistant", model: params.model, content: [{ type: "tool_use", id: "toolu_label", name: "record_label", input }], stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } };
    }
    return { id: "msg_fake", role: "assistant", model: params.model, content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } };
  };
  return { requests, client: { messages: { stream, create }, beta: { messages: { stream } } } };
}

// A tiny real JPEG (1×1) for upload tests.
export const TINY_JPEG = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");

// ---------- Supabase: Auth (JWKS, password, sign-up, verify, recover, Google PKCE), PostgREST profiles ----------
// A stand-in for one Supabase project, with ES256 tokens signed by a key made at startup. It follows the
// rules of the real one that the app relies on: email confirmation, profiles RLS (own row only), role
// 'user' for every new account. Used by the unit tests (as a fetch) and by scripts/serve.mjs (as routes).
import { generateKeyPairSync, sign as signData, randomUUID } from "node:crypto";

const SB_KEYS = generateKeyPairSync("ec", { namedCurve: "P-256" }); // one per process (supabase-js caches the JWKS)
export const FAKE_PUBLISHABLE_KEY = "sb_publishable_local_fake_not_a_real_key";

export function fakeSupabase({ url = "https://fake-project.supabase.co", siteUrl = "http://localhost:4173", publishableKey = FAKE_PUBLISHABLE_KEY } = {}) {
  const base = url.replace(/\/$/, "");
  const path0 = new URL(base).pathname.replace(/\/$/, "");
  const sb = {
    url: base, publishableKey, siteUrl, down: false, googleEmail: "google.owner@example.test",
    users: new Map(), // id → { id, email, password, confirmed, role, provider }
    mail: [],         // { to, kind, link }
    codes: new Map(), refresh: new Map(), otps: new Map(), calls: [],
  };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const sha256b64 = (s) => createHash("sha256").update(s).digest("base64url");
  const byEmail = (email) => [...sb.users.values()].find((u) => u.email === String(email ?? "").toLowerCase());
  const userView = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email,
    email_confirmed_at: u.confirmed ? "2026-12-10T00:00:00Z" : null, app_metadata: { provider: u.provider, providers: [u.provider] },
    user_metadata: {}, identities: [], created_at: "2026-12-10T00:00:00Z", updated_at: "2026-12-10T00:00:00Z", is_anonymous: false });

  sb.token = (u, { aal = "aal1", expiresIn = 3600, iss = `${base}/auth/v1`, key = SB_KEYS.privateKey, extra = {} } = {}) => {
    const now = Math.floor(Date.now() / 1000);
    const h = b64({ alg: "ES256", kid: "fake-key-1", typ: "JWT" });
    const p = b64({ iss, sub: u.id, aud: "authenticated", role: "authenticated", email: u.email, aal, amr: [{ method: "password", timestamp: now }],
      session_id: randomUUID(), is_anonymous: false, iat: now, exp: now + expiresIn, app_metadata: { provider: u.provider }, user_metadata: {}, ...extra });
    return `${h}.${p}.${signData("sha256", Buffer.from(`${h}.${p}`), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  };
  // Test helpers: make a confirmed account directly, and change a role the way the SQL editor would.
  sb.addUser = (email, { password = "correct horse battery", role = "user", confirmed = true, provider = "email" } = {}) => {
    const u = { id: randomUUID(), email: email.toLowerCase(), password, confirmed, role, provider };
    sb.users.set(u.id, u);
    return u;
  };
  sb.setRole = (email, role) => { byEmail(email).role = role; };
  sb.lastMail = (to, kind) => [...sb.mail].reverse().find((m) => m.to === to.toLowerCase() && (!kind || m.kind === kind));
  const session = (u) => {
    const rt = randomBytes(16).toString("hex");
    sb.refresh.set(rt, u.id);
    return { access_token: sb.token(u), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: rt, user: userView(u) };
  };
  const otp = (u, kind) => { const t = randomBytes(16).toString("hex"); sb.otps.set(t, { id: u.id, kind }); return t; };
  const subOf = (auth) => {
    try { return JSON.parse(Buffer.from((auth ?? "").replace(/^Bearer /, "").split(".")[1], "base64url")).sub; } catch { return null; }
  };

  sb.fetch = async (input, init = {}) => {
    const req = input instanceof Request ? input : new Request(input, init);
    const u = new URL(req.url), method = req.method, h = req.headers;
    const p = u.pathname.slice(path0.length);
    sb.calls.push(`${method} ${p}`);
    const j = (v, status = 200, headers = {}) => new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json", ...headers } });
    const err = (status, code, msg) => j({ code: status, error_code: code, msg }, status);
    if (sb.down) return j({ message: "upstream error" }, 503);
    if (p === "/auth/v1/.well-known/jwks.json") return j({ keys: [{ ...SB_KEYS.publicKey.export({ format: "jwk" }), kid: "fake-key-1", alg: "ES256", use: "sig", key_ops: ["verify"] }] });
    if (p === "/auth/v1/authorize" && method === "GET") {
      // Google stand-in: sign the configured Google account in and return to redirect_to with a PKCE code.
      if (u.searchParams.get("provider") !== "google") return err(400, "validation_failed", "Unsupported provider");
      let user = byEmail(sb.googleEmail);
      if (!user) user = sb.addUser(sb.googleEmail, { password: null, provider: "google" });
      const code = randomUUID();
      sb.codes.set(code, { id: user.id, challenge: u.searchParams.get("code_challenge"), method: (u.searchParams.get("code_challenge_method") ?? "").toLowerCase() });
      const back = new URL(u.searchParams.get("redirect_to") || sb.siteUrl);
      back.searchParams.set("code", code);
      return new Response(null, { status: 302, headers: { location: back.href } });
    }
    if (h.get("apikey") !== sb.publishableKey) return j({ message: "Invalid API key" }, 401);
    const body = ["GET", "HEAD"].includes(method) ? {} : await req.json().catch(() => ({}));

    if (p === "/auth/v1/signup" && method === "POST") {
      const email = String(body.email ?? "").toLowerCase();
      if (!/^[^@\s]+@[^@\s]+$/.test(email)) return err(400, "validation_failed", "Unable to validate email address: invalid format");
      if (String(body.password ?? "").length < 8) return err(422, "weak_password", "Password should be at least 8 characters.");
      let user = byEmail(email);
      if (!user) user = sb.addUser(email, { password: body.password, confirmed: false });
      // Real Supabase answers the same for an existing address (no account enumeration).
      if (!user.confirmed) sb.mail.push({ to: email, kind: "confirm", link: `${sb.siteUrl}/console/?token_hash=${otp(user, "email")}&type=email` });
      return j({ ...userView(user), identities: [] });
    }
    if (p === "/auth/v1/verify" && method === "POST") {
      const o = sb.otps.get(body.token_hash);
      if (!o || (body.type === "recovery") !== (o.kind === "recovery")) return err(403, "otp_expired", "Email link is invalid or has expired");
      sb.otps.delete(body.token_hash);
      const user = sb.users.get(o.id);
      user.confirmed = true;
      return j(session(user));
    }
    if (p === "/auth/v1/recover" && method === "POST") {
      const user = byEmail(body.email);
      if (user) sb.mail.push({ to: user.email, kind: "recovery", link: `${sb.siteUrl}/console/reset/?token_hash=${otp(user, "recovery")}&type=recovery` });
      return j({});
    }
    if (p === "/auth/v1/token" && method === "POST") {
      const grant = u.searchParams.get("grant_type");
      if (grant === "password") {
        const user = byEmail(body.email);
        if (!user || user.password == null || user.password !== body.password) return err(400, "invalid_credentials", "Invalid login credentials");
        if (!user.confirmed) return err(400, "email_not_confirmed", "Email not confirmed");
        return j(session(user));
      }
      if (grant === "refresh_token") {
        const id = sb.refresh.get(body.refresh_token);
        if (!id) return err(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
        sb.refresh.delete(body.refresh_token);
        return j(session(sb.users.get(id)));
      }
      if (grant === "pkce") {
        const c = sb.codes.get(body.auth_code);
        if (!c || c.method !== "s256" || sha256b64(String(body.code_verifier ?? "")) !== c.challenge) return err(400, "bad_code_verifier", "code challenge does not match previously saved code verifier");
        sb.codes.delete(body.auth_code);
        return j(session(sb.users.get(c.id)));
      }
      return err(400, "validation_failed", "unsupported grant_type");
    }
    const caller = sb.users.get(subOf(h.get("authorization")));
    if (p === "/auth/v1/user") {
      if (!caller) return err(401, "bad_jwt", "invalid JWT");
      if (method === "PUT") {
        if (body.password != null) {
          if (String(body.password).length < 8) return err(422, "weak_password", "Password should be at least 8 characters.");
          caller.password = body.password;
        }
      }
      return j(userView(caller));
    }
    if (p === "/auth/v1/logout" && method === "POST") return new Response(null, { status: 204 });
    if (p === "/rest/v1/profiles" && method === "GET") {
      // RLS stand-in: only the caller's own row, and only for a token this project signed.
      if (!caller) return j([]);
      const want = u.searchParams.get("id")?.replace(/^eq\./, "");
      return j(want === caller.id ? [{ role: caller.role }] : []);
    }
    return j({ message: `fake Supabase: no route ${method} ${p}` }, 404);
  };
  return sb;
}

// ---------- Square Catalog API (sandbox): a scripted ListCatalog. Records every call; any non-GET is a test failure. ----------
export const SQUARE_CATALOG = {
  objects: [
    { type: "CATEGORY", id: "CAT1", category_data: { name: "Smoothies & batidos" } },
    { type: "ITEM", id: "SQ1", item_data: { name: "Cortadito", variations: [{ type: "ITEM_VARIATION", id: "V1", item_variation_data: { name: "Regular", price_money: { amount: 400, currency: "USD" } } }] } },
    { type: "ITEM", id: "SQ2", item_data: { name: "Mamey Batido", variations: [{ type: "ITEM_VARIATION", id: "V2", item_variation_data: { name: "16 oz", price_money: { amount: 650, currency: "USD" } } }, { type: "ITEM_VARIATION", id: "V3", item_variation_data: { name: "24 oz", price_money: { amount: 800, currency: "USD" } } }] } },
    { type: "ITEM", id: "SQ3", item_data: { name: "Pistachio Cronut", description: "New in the POS", category_id: "CAT1", variations: [{ type: "ITEM_VARIATION", id: "V4", item_variation_data: { name: "Regular", price_money: { amount: 575, currency: "USD" } } }] } },
    { type: "ITEM", id: "SQ4", is_deleted: true, item_data: { name: "Old Thing", variations: [] } },
  ],
};
export function fakeSquare(catalog = SQUARE_CATALOG) {
  const f = { calls: [], token: null };
  f.fetch = async (url, init = {}) => {
    const u = new URL(url);
    f.calls.push(`${init.method ?? "GET"} ${u.origin}${u.pathname}`);
    f.token = init.headers?.Authorization;
    if ((init.method ?? "GET") !== "GET") return new Response("{}", { status: 405 });
    if (init.headers?.Authorization !== "Bearer sq-test-token") return new Response("{}", { status: 401 });
    return new Response(JSON.stringify(catalog), { headers: { "Content-Type": "application/json" } });
  };
  return f;
}
