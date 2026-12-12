// Netlify build: node scripts/build.mjs
// 1. Validate data/menu.json (schema + semantic checks). Any error fails the build and the deploy.
// 2. Copy it to public/data/menu.json.
// 3. Generate the agent list for the Functions from .claude/agents/**.md, live console agents only (`console: true`).
//    Prompt bodies go only into the Functions bundle, never into public/. A missing personality fails the build (D7).
// 4. Bundle @supabase/supabase-js into public/vendor/supabase-js.js and write public/console/config.js
//    from SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (D10). A secret-looking key fails the build, and so
//    does a CSP connect-src in netlify.toml that doesn't name the Supabase project.
// 5. Write public/sw.js from src/sw.js with the cache name menu-<menuVersion>-<sha> and the shell list.
// 6. Copy data/site.json (shop details; nulls are owner placeholders) to public/data/, write public/data/team.json
//    (live console agents' names and roles only, never prompts) and public/index.html from src/index.html with schema.org JSON-LD
//    (CafeOrCoffeeShop + Menu). Placeholders are left OUT of the JSON-LD, never published as fake values.
// On the Free plan env vars reach the build: this script never prints process.env.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { validateMenu } from "../netlify/functions/_lib/menu-validate.mjs";
import { buildSync } from "esbuild";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import standaloneCode from "ajv/dist/standalone/index.js";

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

// 6a. Site details. Kept small on purpose: the build fails if the shape is wrong.
export function checkSite(site) {
  const errs = [];
  if (typeof site?.name !== "string") errs.push("name must be a string");
  const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  for (const d of days) {
    for (const r of site?.hours?.[d] ?? []) if (!Array.isArray(r) || r.length !== 2 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(r[0]) || !/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(r[1]) || r[0] >= r[1]) errs.push(`hours.${d} must be [["HH:MM","HH:MM"]]`);
  }
  for (const k of ["orderUrl", "mapUrl", "url"]) if (site?.[k] != null && !/^https:\/\//.test(site[k])) errs.push(`${k} must be an https:// URL or null`);
  for (const k of ["cateringEmail", "clubEmail"]) if (site?.[k] != null && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(site[k])) errs.push(`${k} must be an email address or null`);
  return errs;
}

// 6b. schema.org JSON-LD for search engines (local-seo). Only confirmed facts: no placeholder address or hours,
// no estimated nutrition and no diet claims (food-labeling-compliance).
export function buildJsonLd(site, menu) {
  const sections = [...menu.categories].sort((a, b) => a.order - b.order).map((c) => ({
    "@type": "MenuSection", name: c.name.en,
    hasMenuItem: menu.items.filter((it) => it.categoryId === c.id && it.availability?.status !== "hidden").map((it) => ({
      "@type": "MenuItem", name: it.name.en, description: it.description.en,
      offers: { "@type": "Offer", price: Math.min(...it.sizes.map((x) => x.price)).toFixed(2), priceCurrency: "USD" },
      ...(it.nutritionSource?.status === "confirmed" ? { nutrition: { "@type": "NutritionInformation", calories: `${it.sizes[0].calories} calories` } } : {}),
    })),
  })).filter((sec) => sec.hasMenuItem.length);
  const ld = {
    "@context": "https://schema.org", "@type": "CafeOrCoffeeShop", name: site.name, servesCuisine: ["Coffee", "Cuban"], currenciesAccepted: "USD",
    hasMenu: { "@type": "Menu", name: `${site.name} menu`, inLanguage: ["en", "es"], hasMenuSection: sections },
  };
  if (site.url) ld.url = site.url;
  if (site.phone) ld.telephone = site.phone;
  if (site.address) ld.address = { "@type": "PostalAddress", streetAddress: site.address.street, addressLocality: site.address.city, addressRegion: site.address.region, postalCode: site.address.postalCode, addressCountry: "US" };
  if (site.hoursConfirmed) {
    const names = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
    ld.openingHoursSpecification = Object.entries(site.hours).flatMap(([d, ranges]) => ranges.map(([opens, closes]) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: names[d], opens, closes: closes === "24:00" ? "23:59" : closes })));
  }
  if (site.cofounders?.length) ld.founder = site.cofounders.map((c) => ({ "@type": "Person", name: c.name }));
  if (site.orderUrl) ld.potentialAction = { "@type": "OrderAction", target: site.orderUrl };
  // "<" escaped so menu text can never close the <script> element.
  return JSON.stringify(ld).replace(/</g, "\\u003c");
}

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
  // `console: true` marks a live Agent Console agent. Anything else (missing or false) is a developer agent that
  // stays in Claude Code. A typo must not silently hide or expose an agent, so only true/false are accepted.
  const consoleField = field("console");
  if (consoleField !== null && consoleField !== "true" && consoleField !== "false") throw new Error(`${file}: console must be true or false (got "${consoleField}")`);
  return {
    name, displayName: personality.name, role: roleFrom(description, personality.name),
    model: field("model") ?? "inherit", console: consoleField === "true", personality, body,
  };
}
// Only live console agents reach the Functions bundle and public/data/team.json. Developer agents' prompts never
// leave the repo, so the agents Functions can't run them even if a caller asks by name.
export const consoleAgents = (agents) => agents.filter((a) => a.console === true);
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
  const live = consoleAgents(agents);
  if (!live.length) fail("no agent has console: true, so the Agent Console would be empty");
  mkdirSync(p("netlify/functions/_generated"), { recursive: true });
  writeFileSync(p("netlify/functions/_generated/agents.mjs"),
    `// Generated by scripts/build.mjs from .claude/agents (console: true only). Server-only (bodies are prompts). Do not edit.\nexport default ${JSON.stringify(live, null, 1)};\n`);
  console.log(`agents ${live.length} live in the console: ${live.map((a) => `${a.displayName} (${a.name}, ${a.model})`).join(", ")}; ${agents.length - live.length} developer agents stay in Claude Code`);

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

  // 4b. The Live demo page validates its drafts in the browser with THE SAME validator as the build and Approve:
  // the menu schema compiled to standalone code (Ajv's own generator, so no eval: the CSP stays strict) plus
  // menu-rules.mjs and operations-core.mjs, bundled into public/js/demo-engine.js. Generated, never committed.
  const schemaForDemo = JSON.parse(readFileSync(p("data/menu.schema.json"), "utf8"));
  const ajvDemo = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, code: { source: true } });
  addFormats(ajvDemo);
  writeFileSync(p("netlify/functions/_generated/menu-schema-validator.cjs"), standaloneCode(ajvDemo, ajvDemo.compile(schemaForDemo)));
  buildSync({
    stdin: {
      contents: 'import validateSchema from "./netlify/functions/_generated/menu-schema-validator.cjs";\n' +
        'import { makeValidateMenu } from "./netlify/functions/_lib/menu-rules.mjs";\n' +
        'export const validateMenu = makeValidateMenu(validateSchema);\n' +
        'export { applyOperations, bumpVersion } from "./netlify/functions/_lib/operations-core.mjs";',
      resolveDir: root, loader: "js",
    },
    bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, outfile: p("public/js/demo-engine.js"), logLevel: "error",
  });
  console.log(`demo  validator + operations bundled for the browser (${Math.round(statSync(p("public/js/demo-engine.js")).size / 1024)} KB)`);

  // 4c. Owner tools demo (supplier labels, Square sync, photo import, weekly review, audit): the SAME pure logic the Functions use
  // (owner-core.mjs), bundled with the validator and operations so the class demo works with no server and no keys.
  // Also the QR code library (qrcode-generator, MIT) as public/vendor/qrcode.js. Both generated, never committed.
  buildSync({
    stdin: {
      contents: 'export * from "./netlify/functions/_lib/owner-core.mjs";\n' +
        'export * from "./netlify/functions/_lib/label-core.mjs";\n' +
        'import validateSchema from "./netlify/functions/_generated/menu-schema-validator.cjs";\n' +
        'import { makeValidateMenu } from "./netlify/functions/_lib/menu-rules.mjs";\n' +
        'export const validateMenu = makeValidateMenu(validateSchema);\n' +
        'export { applyOperations, bumpVersion } from "./netlify/functions/_lib/operations-core.mjs";',
      resolveDir: root, loader: "js",
    },
    bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, outfile: p("public/js/owner-engine.js"), logLevel: "error",
  });
  buildSync({
    stdin: { contents: 'import qrcode from "qrcode-generator";\nexport default function qrMatrix(text) { const q = qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(); return { size: n, dark: (r, c) => q.isDark(r, c) }; }', resolveDir: root, loader: "js" },
    bundle: true, format: "esm", platform: "browser", target: "es2022", minify: true, outfile: p("public/vendor/qrcode.js"), logLevel: "error",
  });
  console.log("owner owner-tools engine and QR library bundled for the browser");

  // 6. Site details, public team list, index.html with JSON-LD.
  let site;
  try { site = JSON.parse(readFileSync(p("data/site.json"), "utf8")); } catch (e) { fail(`data/site.json is not valid JSON (${e.message})`); }
  const siteErrors = checkSite(site);
  if (siteErrors.length) { for (const e of siteErrors) console.error(`error site.json: ${e}`); fail("data/site.json is invalid"); }
  writeFileSync(p("public/data/site.json"), JSON.stringify(site, null, 2));
  writeFileSync(p("public/data/team.json"), JSON.stringify(live.map((a) => ({ name: a.name, displayName: a.displayName, role: a.role })), null, 1));
  const template = readFileSync(p("src/index.html"), "utf8");
  const marker = "<!-- seo:jsonld (scripts/build.mjs writes schema.org CafeOrCoffeeShop + Menu here) -->";
  if (!template.includes(marker)) fail("src/index.html: the seo:jsonld marker is missing");
  const siteUrl = (site.url ?? "").replace(/\/$/, "");
  writeFileSync(p("public/index.html"), template.replace(marker, `<script type="application/ld+json">${buildJsonLd(site, menu)}</script>`).replaceAll("__SITE_URL__", siteUrl));
  const todo = ["orderUrl", "address", "phone", "story", "cateringEmail", "clubEmail"].filter((k) => site[k] == null);
  if (!site.hoursConfirmed) todo.push("hoursConfirmed");
  if (!site.menuguard?.salesEmail) todo.push("menuguard.salesEmail");
  console.log(`site  ${todo.length ? `placeholders to fill (docs/placeholders.md): ${todo.join(", ")}` : "all details set"}`);

  // 5. Service worker. The shell list is every file in public/ except data, menu photos, console and sw.js itself.
  const SHELL_SKIP = [/^demo\/sample-supplier-label\.png$/, /^js\/demo-engine\.js$/, /^js\/owner-engine\.js$/, /^data\//, /^images\/menu\//, /^console\//, /^vendor\//, /^sw\.js$/, /^404\.html$/, /^_headers$/, /\.map$/, /(^|\/)\./];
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
