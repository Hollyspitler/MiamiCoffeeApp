// Example 1: a modern Netlify Function (default export + config) that sets its OWN headers,
// because netlify.toml [[headers]] don't apply to Function responses.
// Run: node knowledge/netlify-engineer/examples/01-function-handler.mjs   (calls the handler locally)
// Facts: docs/functions-and-limits.md, docs/headers-and-env-vars.md
import assert from "node:assert/strict";

const SECURITY = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" };

async function handler(req, context) {
  if (req.method !== "GET") {
    return Response.json({ error: "method not allowed" }, { status: 405, headers: { Allow: "GET", ...SECURITY } });
  }
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") === "es" ? "es" : "en";
  const body = { ok: true, lang, deploy: context?.deploy?.context ?? "local", requestId: context?.requestId ?? null };
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=60", ...SECURITY } });
}
export default handler;

export const config = { path: "/api/hello", method: ["GET", "POST"] }; // POST reaches us so we can answer 405 ourselves

// ---- local check (Netlify calls the default export with a Request and a Context) ----
const fakeContext = { requestId: "01TEST", deploy: { context: "dev" }, site: { url: "http://localhost:8888" } };

let res = await handler(new Request("http://localhost:8888/api/hello?lang=es"), fakeContext);
assert.equal(res.status, 200);
assert.equal(res.headers.get("x-content-type-options"), "nosniff");
assert.equal(res.headers.get("cache-control"), "public, max-age=60");
assert.deepEqual(await res.json(), { ok: true, lang: "es", deploy: "dev", requestId: "01TEST" });

res = await handler(new Request("http://localhost:8888/api/hello", { method: "POST" }), fakeContext);
assert.equal(res.status, 405);
assert.equal(res.headers.get("allow"), "GET");
assert.ok(config.path.startsWith("/"));
console.log("OK: GET returns JSON with its own security and cache headers; POST gets 405");
