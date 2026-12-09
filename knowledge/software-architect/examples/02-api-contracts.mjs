// Example 2: the /api/* contracts as executable checks. Builders and QA run responses through these,
// so a Function can't silently change its shape.
// Run: node knowledge/software-architect/examples/02-api-contracts.mjs
import assert from "node:assert/strict";

// Tiny schema checker: { field: "string" | "number" | "boolean" | "null|object" | [schema] | {nested} }
export function check(value, schema, path = "$") {
  const errs = [];
  if (Array.isArray(schema)) {
    if (!Array.isArray(value)) return [`${path}: expected array`];
    value.forEach((v, i) => errs.push(...check(v, schema[0], `${path}[${i}]`)));
  } else if (typeof schema === "object") {
    if (value === null || typeof value !== "object") return [`${path}: expected object`];
    for (const [k, s] of Object.entries(schema)) {
      const optional = k.endsWith("?"); const key = optional ? k.slice(0, -1) : k;
      if (!(key in value)) { if (!optional) errs.push(`${path}.${key}: missing`); continue; }
      errs.push(...check(value[key], s, `${path}.${key}`));
    }
  } else {
    const ok = schema.split("|").some((t) => (t === "null" ? value === null : typeof value === t));
    if (!ok) errs.push(`${path}: expected ${schema}, got ${value === null ? "null" : typeof value}`);
  }
  return errs;
}

export const CONTRACTS = {
  "GET /api/availability 200": {
    headers: { "cache-control": /^public, max-age=30$/ },
    body: { date: "string", items: "object" },
  },
  "POST /api/nutrition/estimate 200": {   // returns a proposal, never writes menu.json
    headers: { "cache-control": /no-store/ },
    body: { summary: "string", operations: [{ op: "string", itemId: "string", sizeId: "string", values: { calories: "number" },
            nutritionSource: { status: "string", method: "string", fdcIds: ["number"] } }] },
  },
  "GET /api/agents 200": { headers: { "cache-control": /no-store/ },
    body: [{ name: "string", displayName: "string", role: "string", model: "string", personality: { voice: "string", workingStyle: "string" } }] },
  "POST /api/agents/approve 200": { headers: { "cache-control": /no-store/ }, body: { sha: "string", url: "string" } },
  "POST /api/agents/approve 409": { headers: {}, body: { error: "string" } },
  // D8–D10: every console Function verifies the Supabase access token and reads the role (docs/03, docs/04 §4.4).
  "GET /api/me 200": { headers: { "cache-control": /no-store/ }, body: { userId: "string", email: "string|null", role: "string", aal: "string" } },
  "ANY /api/* 401": { headers: { "cache-control": /no-store/, "www-authenticate": /^Bearer\b/ }, body: { error: "string", message: "string" } },
  "ANY /api/* 403": { headers: { "cache-control": /no-store/ }, body: { error: "string", message: "string" } },
  "ANY /api/* 503": { headers: { "cache-control": /no-store/ }, body: { error: "string", message: "string" } },
};

// Allowed error codes per status. Anything else is drift.
export const AUTH_ERRORS = { 401: ["auth_required"], 403: ["not_super_admin", "cross_origin", "mfa_required"], 503: ["auth_unavailable"] };

export function checkResponse(name, { headers, body }) {
  const c = CONTRACTS[name]; const errs = check(body, c.body);
  for (const [h, re] of Object.entries(c.headers)) if (!re.test(headers[h] ?? "")) errs.push(`header ${h}: "${headers[h]}" !~ ${re}`);
  if (typeof body?.date === "string" && !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) errs.push("$.date: must be YYYY-MM-DD (shop date)");
  const status = Number(name.split(" ").pop());
  if (AUTH_ERRORS[status] && !AUTH_ERRORS[status].includes(body?.error)) errs.push(`$.error: "${body?.error}" is not one of ${AUTH_ERRORS[status].join(", ")}`);
  if (name === "GET /api/me 200" && !["user", "super_admin"].includes(body?.role)) errs.push("$.role: must be user or super_admin");
  for (const op of body?.operations ?? []) if (op.nutritionSource?.status !== "estimated") errs.push("$.operations: USDA estimates must be status \"estimated\"");
  return errs;
}

assert.deepEqual(checkResponse("GET /api/availability 200", {
  headers: { "cache-control": "public, max-age=30" },
  body: { date: "2026-12-09", items: { "guava-pastelito": { soldOut: true, by: "Ana", at: "2026-12-09T14:50:00Z" } } },
}), []);
assert.deepEqual(checkResponse("POST /api/nutrition/estimate 200", {
  headers: { "cache-control": "no-store" },
  body: { summary: "Estimate cortadito", operations: [{ op: "set_nutrition", itemId: "cortadito", sizeId: "4oz", values: { calories: 70 },
          nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: [171890, 171265] } }] },
}), []);
const drift = checkResponse("GET /api/availability 200", {
  headers: { "cache-control": "no-cache" }, body: { date: "12/09/2026", soldOut: ["guava-pastelito"] },
});
console.log(drift.join("\n"));
assert.equal(drift.length, 3); // items missing, bad date, wrong cache header
const confirmed = checkResponse("POST /api/nutrition/estimate 200", { headers: { "cache-control": "no-store" },
  body: { summary: "x", operations: [{ op: "set_nutrition", itemId: "cortadito", sizeId: "4oz", values: { calories: 70 },
          nutritionSource: { status: "confirmed", method: "usda-fdc", fdcIds: [171890] } }] } });
assert.equal(confirmed.length, 1, "an estimate can't claim to be confirmed");
assert.deepEqual(checkResponse("GET /api/agents 200", { headers: { "cache-control": "no-store" },
  body: [{ name: "menu-data-nutrition", displayName: "Rafa", role: "Menu Data and Nutrition Expert", model: "sonnet",
           personality: { voice: "Precise and friendly", workingStyle: "Shows the recipe math" } }] }), []);

// Auth contracts (D8–D10).
assert.deepEqual(checkResponse("GET /api/me 200", { headers: { "cache-control": "no-store" },
  body: { userId: "00000000-0000-4000-8000-000000000001", email: "admin@example.com", role: "super_admin", aal: "aal2" } }), []);
assert.deepEqual(checkResponse("ANY /api/* 401", { headers: { "cache-control": "no-store", "www-authenticate": "Bearer" },
  body: { error: "auth_required", message: "Please sign in again." } }), []);
for (const error of ["not_super_admin", "cross_origin", "mfa_required"])
  assert.deepEqual(checkResponse("ANY /api/* 403", { headers: { "cache-control": "no-store" }, body: { error, message: "x" } }), []);
assert.deepEqual(checkResponse("ANY /api/* 503", { headers: { "cache-control": "no-store" }, body: { error: "auth_unavailable", message: "x" } }), []);
const noChallenge = checkResponse("ANY /api/* 401", { headers: { "cache-control": "no-store" }, body: { error: "unauthorized", message: "x" } });
assert.equal(noChallenge.length, 2, "401 needs WWW-Authenticate: Bearer and a known code");
assert.equal(checkResponse("GET /api/me 200", { headers: { "cache-control": "no-store" },
  body: { userId: "u", email: null, role: "admin", aal: "aal1" } }).length, 1, "only user or super_admin");
console.log("OK: valid responses pass; a drifted availability response, a 'confirmed' estimate and off-contract auth errors are caught");
