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
  "GET /api/weather 200": {
    headers: { "cache-control": /^public, max-age=(900|60)$/ },
    body: { weather: "object|null", pick: { style: "string", drink: "string", "alt?": "string", reason: "string" } },
  },
  "GET /api/agents 200": { headers: { "cache-control": /no-store/ }, body: [{ name: "string", description: "string", model: "string" }] },
  "POST /api/agents/approve 200": { headers: { "cache-control": /no-store/ }, body: { sha: "string", url: "string" } },
  "POST /api/agents/approve 409": { headers: {}, body: { error: "string" } },
};

export function checkResponse(name, { headers, body }) {
  const c = CONTRACTS[name]; const errs = check(body, c.body);
  for (const [h, re] of Object.entries(c.headers)) if (!re.test(headers[h] ?? "")) errs.push(`header ${h}: "${headers[h]}" !~ ${re}`);
  if (body?.pick?.style && !["iced", "hot"].includes(body.pick.style)) errs.push("$.pick.style: must be iced|hot");
  return errs;
}

assert.deepEqual(checkResponse("GET /api/weather 200", {
  headers: { "cache-control": "public, max-age=900" },
  body: { weather: { apparent_temperature: 91 }, pick: { style: "iced", drink: "Cold brew", alt: "Cortadito", reason: "It feels like 91°" } },
}), []);
assert.deepEqual(checkResponse("GET /api/weather 200", {
  headers: { "cache-control": "public, max-age=60" }, body: { weather: null, pick: { style: "iced", drink: "Iced latte", reason: "Today's pick" } },
}), []);
const drift = checkResponse("GET /api/weather 200", {
  headers: { "cache-control": "no-cache" }, body: { pick: { style: "cold", drink: "Cold brew" } },
});
console.log(drift.join("\n"));
assert.equal(drift.length, 4);
assert.deepEqual(checkResponse("GET /api/agents 200", { headers: { "cache-control": "no-store" },
  body: [{ name: "qa-engineer", description: "QA and test engineer…", model: "sonnet" }] }), []);
console.log("OK: valid responses pass; a drifted weather response is caught (missing fields, bad style, wrong cache)");
