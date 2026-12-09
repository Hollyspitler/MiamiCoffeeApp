// Example 2: check the console CSP for the Supabase design (D8, D10): scripts only from our origin (supabase-js is
// vendored), fetch/XHR only to our origin and the Supabase project, no inline script, no framing.
// Facts: docs/supabase-auth-security.md, knowledge/supabase-auth-engineer/docs/setup-checklist-and-csp.md.
// Run from the repo root: node knowledge/security-engineer/examples/02-csp-check.mjs
import assert from "node:assert/strict";

export function parseCsp(header) {
  return Object.fromEntries(header.split(";").map((d) => d.trim()).filter(Boolean)
    .map((d) => { const [name, ...vals] = d.split(/\s+/); return [name.toLowerCase(), vals]; }));
}

export function checkCsp(header, supabaseUrl) {
  const csp = parseCsp(header), f = [];
  const origin = new URL(supabaseUrl).origin;
  const src = (d) => csp[d] ?? csp["default-src"] ?? [];
  if (src("script-src").some((v) => v !== "'self'")) f.push(`[High] script-src allows ${src("script-src").filter((v) => v !== "'self'").join(" ")} (vendor supabase-js instead)`);
  const connect = src("connect-src");
  if (!connect.includes(origin)) f.push(`[High] connect-src misses ${origin} (sign-in and role reads would fail)`);
  const extra = connect.filter((v) => v !== "'self'" && v !== origin);
  if (extra.length) f.push(`[Medium] connect-src also allows ${extra.join(" ")}`);
  if (Object.values(csp).flat().some((v) => /unsafe-inline|unsafe-eval/.test(v))) f.push("[High] unsafe-inline/unsafe-eval: tokens are in JS-readable storage, XSS = account takeover");
  if ((csp["frame-ancestors"] ?? []).join(" ") !== "'none'") f.push("[Medium] frame-ancestors should be 'none'");
  if (!csp["base-uri"]) f.push("[Low] set base-uri 'self'");
  return f;
}

const SUPABASE_URL = "https://abcdefghijklmnopqrst.supabase.co";
const good = "default-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self' https://abcdefghijklmnopqrst.supabase.co; frame-ancestors 'none'; base-uri 'self'";
assert.deepEqual(checkCsp(good, SUPABASE_URL), []);

const cdn = "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; connect-src 'self' https://*.supabase.co";
const found = checkCsp(cdn, SUPABASE_URL);
console.log(found.map((x) => " - " + x).join("\n"));
assert.equal(found.filter((x) => x.startsWith("[High]")).length, 3);

// The old design's CSP (connect-src 'self' only) breaks Supabase sign-in.
assert.ok(checkCsp("default-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'", SUPABASE_URL)[0].includes("connect-src misses"));
console.log("OK: the console CSP allows only our origin and the Supabase project; CDN scripts, inline scripts and wildcard origins are flagged");
