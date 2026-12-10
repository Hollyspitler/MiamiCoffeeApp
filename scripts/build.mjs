// Netlify build: node scripts/build.mjs
// 1. Validate data/menu.json (schema + semantic checks). Any error fails the build and the deploy.
// 2. Copy it to public/data/menu.json.
// 3. Generate the agent list for the Functions from .claude/agents/**.md. Prompt bodies go only into
//    the Functions bundle, never into public/. A missing personality fails the build (D7).
// 4. Bundle @supabase/supabase-js into public/vendor/supabase-js.js and write public/console/config.js
//    from SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (D10). A secret-looking key fails the build, and so
//    does a CSP connect-src in netlify.toml that doesn't name the Supabase project.
// 5. Write public/sw.js from src/sw.js with the cache name menu-<menuVersion>-<sha> and the shell list.
// On the Free plan env vars reach the build: this script never prints process.env.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { validateMenu } from "../netlify/functions/_lib/menu-validate.mjs";
import { buildSync } from "esbuild";

const root = new URL("..", import.meta.url).pathname;
const p = (...a) => join(root, ...a);
const fail = (msg) => { console.error(`BUILD FAILED: ${msg}`); process.exit(1); };

// 1–2. Menu
const menuText = readFileSync(p("data/menu.json"), "utf8");
let menu;
try { menu = JSON.parse(menuText); } catch (e) { fail(`data/menu.json is not valid JSON (${e.message})`); }
const report = validateMenu(menu);
for (const w of report.warnings) console.log(`warn  ${w}`);
if (!report.valid) { for (const e of report.errors) console.error(`error ${e}`); fail("data/menu.json is invalid"); }
mkdirSync(p("public/data"), { recursive: true });
writeFileSync(p("public/data/menu.json"), menuText);
console.log(`menu  ${menu.menuVersion}: ${menu.items.length} items valid`);

// 3. Agents
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : f.endsWith(".md") ? [join(dir, f)] : []));
// First sentence of the description, without a leading "Name, " (some descriptions start with the persona's name).
function roleFrom(description, displayName) {
  const first = description.split(/(?<=\.)\s/)[0].replace(/\.$/, "");
  const r = first.startsWith(`${displayName}, `) ? first.slice(displayName.length + 2).replace(/,\s*/, " ").replace(/^the\s+/i, "") : first;
  return r.charAt(0).toUpperCase() + r.slice(1);
}

export function parseAgent(text, file = "agent") {
  const fm = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!fm) throw new Error(`${file}: no frontmatter`);
  const field = (k) => {
    const m = new RegExp(`^${k}:\\s*(.*)$`, "m").exec(fm[1]);
    return m ? m[1].trim().replace(/^"(.*)"$/, "$1") : null;
  };
  const body = fm[2].trim();
  const pers = /## Your personality\s*\n([\s\S]*?)(?:\n## |\n# |$)/.exec(body);
  const line = (label) => new RegExp(`^- \\*\\*${label}:\\*\\*\\s*(.+)$`, "m").exec(pers?.[1] ?? "")?.[1]?.trim();
  const personality = { name: line("Name"), voice: line("Voice"), workingStyle: line("Working style") };
  if (!personality.name || !personality.voice || !personality.workingStyle) throw new Error(`${file}: "## Your personality" needs Name, Voice and Working style (D7)`);
  const name = field("name"), description = field("description") ?? "";
  if (!name) throw new Error(`${file}: frontmatter has no name`);
  return {
    name, displayName: personality.name, role: roleFrom(description, personality.name),
    model: field("model") ?? "inherit", personality, body,
  };
}
// The browser may only ever see the project URL and a publishable key (D10).
export function checkSupabaseConfig(url, key, netlifyToml) {
  if (!url && !key) return;
  if (!url || !key) throw new Error("set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or neither");
  let u;
  try { u = new URL(url); } catch { throw new Error("SUPABASE_URL is not a URL"); }
  if (/^sb_secret_/.test(key) || /service_role/.test(Buffer.from(key.split(".")[1] ?? "", "base64url").toString("utf8")))
    throw new Error("SUPABASE_PUBLISHABLE_KEY is a SECRET key. Never use it here: rotate it in Supabase and set the publishable key");
  if (!/^sb_publishable_/.test(key)) throw new Error("SUPABASE_PUBLISHABLE_KEY should start with sb_publishable_");
  const local = ["localhost", "127.0.0.1"].includes(u.hostname);
  const csp = /Content-Security-Policy\s*=\s*"([^"]*)"/.exec(netlifyToml)?.[1] ?? "";
  const connect = /connect-src([^;]*)/.exec(csp)?.[1]?.trim().split(/\s+/) ?? [];
  if (!local && !connect.includes(u.origin)) throw new Error(`netlify.toml CSP connect-src must include ${u.origin}`);
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  let agents;
  try {
    agents = walk(p(".claude/agents")).sort().map((f) => parseAgent(readFileSync(f, "utf8"), relative(root, f)));
  } catch (e) { fail(e.message); }
  const dupes = agents.map((a) => a.name).filter((n, i, all) => all.indexOf(n) !== i);
  if (dupes.length) fail(`duplicate agent names: ${dupes.join(", ")}`);
  mkdirSync(p("netlify/functions/_generated"), { recursive: true });
  writeFileSync(p("netlify/functions/_generated/agents.mjs"),
    `// Generated by scripts/build.mjs from .claude/agents. Server-only (bodies are prompts). Do not edit.\nexport default ${JSON.stringify(agents, null, 1)};\n`);
  console.log(`agents ${agents.length}: ${agents.map((a) => `${a.displayName} (${a.name}, ${a.model})`).join(", ")}`);

  // 4. Supabase for the console. Generated, never committed (.gitignore).
  mkdirSync(p("public/vendor"), { recursive: true });
  buildSync({
    stdin: { contents: 'export { createClient } from "@supabase/supabase-js";', resolveDir: root, loader: "js" },
    bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, legalComments: "eof",
    outfile: p("public/vendor/supabase-js.js"), logLevel: "error",
  });
  const sbUrl = process.env.SUPABASE_URL?.trim() || null, sbKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || null;
  try { checkSupabaseConfig(sbUrl, sbKey, readFileSync(p("netlify.toml"), "utf8")); } catch (e) { fail(e.message); }
  writeFileSync(p("public/console/config.js"),
    `// Generated by scripts/build.mjs from Netlify env vars. Public values only (project URL, publishable key).\n` +
    `export const SUPABASE_URL = ${JSON.stringify(sbUrl)};\nexport const SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(sbKey)};\n`);
  console.log(`auth  supabase-js bundled; console config ${sbUrl ? `for ${new URL(sbUrl).host}` : "not set (console shows setup message)"}`);

  // 5. Service worker. The shell list is every file in public/ except data, menu photos, console and sw.js itself.
  const SHELL_SKIP = [/^data\//, /^images\/menu\//, /^console\//, /^vendor\//, /^sw\.js$/, /^404\.html$/, /^_headers$/, /\.map$/, /(^|\/)\./];
  const files = (function list(dir) {
    return readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? list(join(dir, f)) : [join(dir, f)]));
  })(p("public")).map((f) => relative(p("public"), f)).filter((f) => !SHELL_SKIP.some((r) => r.test(f))).sort();
  const urls = ["/", ...files.filter((f) => f !== "index.html").map((f) => `/${f}`)];
  let sha = process.env.COMMIT_REF?.slice(0, 7);
  if (!sha) { try { sha = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { cwd: root }).toString().trim(); } catch { sha = "local"; } }
  // Also hash the shell bytes so an uncommitted local change still gets a fresh cache.
  const hash = createHash("sha256");
  for (const f of files) hash.update(f).update(readFileSync(p("public", f)));
  const cacheName = `menu-${menu.menuVersion}-${sha}-${hash.digest("hex").slice(0, 6)}`;
  const sw = readFileSync(p("src/sw.js"), "utf8")
    .replace('"__CACHE_NAME__"', JSON.stringify(cacheName))
    .replace('["__SHELL__"]', JSON.stringify(urls));
  if (sw.includes("__CACHE_NAME__") || sw.includes("__SHELL__")) fail("src/sw.js placeholders missing");
  writeFileSync(p("public/sw.js"), sw);
  console.log(`sw    ${cacheName}, ${urls.length} shell files`);
  if (!existsSync(p("public/icons/icon-192.png"))) fail("icons missing: run npm run icons");
}
