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
  return { requests, client: { messages: { stream }, beta: { messages: { stream } } } };
}

// A tiny real JPEG (1×1) for upload tests.
export const TINY_JPEG = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");
