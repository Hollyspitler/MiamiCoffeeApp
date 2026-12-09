// Example 2: lint our netlify.toml: build/publish/functions set, security headers present,
// sw.js not cached, and NO secrets in the file (it is committed and the repo is public).
// Run: npm i -D smol-toml && node knowledge/netlify-engineer/examples/02-check-netlify-toml.mjs [netlify.toml]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
let parse;
try { ({ parse } = await import("smol-toml")); }
catch { console.error("Install the parser first: npm i -D smol-toml"); process.exit(1); }

export function lintNetlifyToml(text) {
  const t = parse(text), problems = [];
  if (t.build?.publish !== "public") problems.push("build.publish should be 'public'");
  if (!t.build?.command) problems.push("build.command missing (menu validation, agent list and cache version run at build)");
  if (t.functions?.directory && t.functions.directory !== "netlify/functions") problems.push("functions.directory should be netlify/functions");
  const headers = t.headers ?? [];
  const all = headers.find((h) => h.for === "/*")?.values ?? {};
  for (const h of ["Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy"])
    if (!all[h]) problems.push(`missing ${h} on /*`);
  if (/unsafe-inline/.test(all["Content-Security-Policy"] ?? "")) problems.push("CSP must not allow 'unsafe-inline'");
  const sw = headers.find((h) => h.for === "/sw.js")?.values ?? {};
  if (!/no-cache/.test(sw["Cache-Control"] ?? "")) problems.push("/sw.js needs Cache-Control: no-cache");
  if (/(sk-ant-|github_pat_|ghp_|ANTHROPIC_API_KEY\s*=|GITHUB_TOKEN\s*=|PROPOSAL_SIGNING_SECRET\s*=|sb_secret_|SUPABASE_SECRET_KEY\s*=|SUPABASE_SERVICE_ROLE_KEY\s*=|USDA_FDC_API_KEY\s*=)/.test(text))
    problems.push("SECRET IN netlify.toml: remove it and rotate the key now");
  return problems;
}

const good = `
[build]
  command = "node scripts/build.mjs"
  publish = "public"
[functions]
  directory = "netlify/functions"
[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
`;
assert.deepEqual(lintNetlifyToml(good), []);

const bad = good.replace("default-src 'self'", "default-src 'self' 'unsafe-inline'")
  .replace('publish = "public"', 'publish = "public"\n[build.environment]\n  GITHUB_TOKEN = "github_pat_123"');
const found = lintNetlifyToml(bad);
console.log(found.join("\n"));
assert.equal(found.length, 2);

if (process.argv[2]) console.log(lintNetlifyToml(readFileSync(process.argv[2], "utf8")));
console.log("OK: good config passes; unsafe-inline and a committed token are caught");
