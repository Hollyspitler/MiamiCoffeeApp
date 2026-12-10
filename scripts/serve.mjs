// Local server for development and the e2e tests: serves public/ with the same headers as
// netlify.toml and runs the real Function handlers, with in-memory Blobs and FAKE GitHub, Claude and
// USDA and a FAKE Supabase project at /__supabase (tests/fakes.mjs). Nothing leaves this machine.
// For real services use `netlify dev`.
// Run: npm run build && npm run serve   → http://localhost:4173
// Local accounts (fake Supabase): owner@local.test (super_admin) and staff@local.test (user), both with
// password "local-password-1". Sign-up and reset emails are printed to this terminal instead of sent.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { randomBytes } from "node:crypto";
import { useMemoryStores } from "../netlify/functions/_lib/stores.mjs";
import { setGitHubFetch } from "../netlify/functions/_lib/github.mjs";
import { setClaudeClientFactory } from "../netlify/functions/_lib/claude.mjs";
import { setFdcFetch } from "../netlify/functions/_lib/fdc.mjs";
import { setAuthFetch } from "../netlify/functions/_lib/auth.mjs";
import { setWeatherFetch, resetWeatherCache } from "../netlify/functions/weather.mjs";
import { setSquareFetch } from "../netlify/functions/_lib/square.mjs";
import { fakeGitHub, fakeClaude, fakeFdc, fakeSupabase, fakeWeather, fakeSquare } from "../tests/fakes.mjs";

const root = new URL("..", import.meta.url).pathname;
const PORT = Number(process.env.PORT ?? 4173);

// Local, throwaway values only (never real secrets).
const SITE = `http://localhost:${PORT}`;
process.env.SUPABASE_URL = `${SITE}/__supabase`;
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_local_fake_not_a_real_key";
process.env.PROPOSAL_SIGNING_SECRET = randomBytes(32).toString("hex");
process.env.ANTHROPIC_API_KEY = "local-fake";
process.env.GITHUB_TOKEN = "local-fake";
process.env.GITHUB_REPO = "local/fake";
process.env.USDA_FDC_API_KEY = "local-fake";
process.env.SQUARE_ACCESS_TOKEN = "sq-test-token"; // local fake Square sandbox only
process.env.POLL_PRESENTER_CODE = "class-demo"; // local only; set your own in Netlify
process.env.INSIGHTS_ENABLED = "1"; // local only; default OFF on Netlify
// Fresh fakes; POST /__reset (this local server only) starts over so e2e runs don't affect each other.
// GET /__mail?to=… returns the last email link the fake Supabase "sent" (e2e and local dev only).
let sb;
function resetFakes() {
  sb = fakeSupabase({ url: process.env.SUPABASE_URL, siteUrl: SITE, publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY });
  sb.addUser("owner@local.test", { password: "local-password-1", role: "super_admin" });
  sb.addUser("staff@local.test", { password: "local-password-1" });
  setAuthFetch(sb.fetch);
  useMemoryStores();
  setGitHubFetch(fakeGitHub().fetch);
  setClaudeClientFactory(() => fakeClaude({ delayMs: 15 }).client);
  setFdcFetch(fakeFdc().fetch);
  setSquareFetch(fakeSquare().fetch);
  // Weather: a fake NWS (88 F, mostly sunny) so the Home widget works offline from api.weather.gov.
  weather = fakeWeather();
  setWeatherFetch(weather.fetch);
  resetWeatherCache();
}
let weather;
resetFakes();

// Routes from each Function's config.path (":id" segments supported).
const functions = [];
for (const f of readdirSync(join(root, "netlify/functions")).filter((f) => f.endsWith(".mjs"))) {
  const mod = await import(join(root, "netlify/functions", f));
  for (const p of [mod.config?.path].flat().filter(Boolean)) {
    functions.push({ re: new RegExp(`^${p.replace(/:[a-z]+/g, "[^/]+")}$`), mod, background: Boolean(mod.config?.background) });
  }
}

// Headers from netlify.toml ([[headers]] blocks: for = "...", then key = "value" lines).
const headerRules = [];
for (const block of readFileSync(join(root, "netlify.toml"), "utf8").split("[[headers]]").slice(1)) {
  const forPath = /for\s*=\s*"([^"]+)"/.exec(block)?.[1];
  const values = Object.fromEntries([...block.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"([^"]*)"/gm)].filter(([, k]) => k !== "for").map(([, k, v]) => [k, v]));
  headerRules.push({ re: new RegExp(`^${forPath.replace(/\*/g, ".*")}$`), values });
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === "/__reset" && req.method === "POST") { resetFakes(); res.writeHead(204).end(); return; }
  if (url.pathname === "/console/config.js") {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" })
      .end(`export const SUPABASE_URL = ${JSON.stringify(process.env.SUPABASE_URL)};\nexport const SUPABASE_PUBLISHABLE_KEY = ${JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY)};\n`);
    return;
  }
  if (url.pathname === "/__mail") {
    const m = sb.lastMail(url.searchParams.get("to") ?? "", url.searchParams.get("kind"));
    res.writeHead(m ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(m ?? {}));
    return;
  }
  // Local only: /__weather?temp=62&forecast=Light%20Rain  or  /__weather?fail=1  changes the fake NWS reading.
  if (url.pathname === "/__weather" && req.method === "POST") {
    if (url.searchParams.get("fail") !== null) weather.fail = url.searchParams.get("fail") === "1";
    if (url.searchParams.get("temp")) weather.reading = { ...weather.reading, temperature: Number(url.searchParams.get("temp")), shortForecast: url.searchParams.get("forecast") ?? "Sunny" };
    resetWeatherCache();
    res.writeHead(204).end();
    return;
  }
  if (url.pathname === "/__role" && req.method === "POST") { sb.setRole(url.searchParams.get("email"), url.searchParams.get("role")); res.writeHead(204).end(); return; }
  if (url.pathname === "/__supabase/__down" && req.method === "POST") { sb.down = url.searchParams.get("on") === "1"; res.writeHead(204).end(); return; }
  if (url.pathname.startsWith("/__supabase/")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks);
    const response = await sb.fetch(new Request(url, { method: req.method, headers: req.headers, body }));
    const m = /\/(recover|signup)$/.test(url.pathname) ? sb.mail.at(-1) : null;
    if (m) console.log(`[fake-supabase] email to ${m.to}: ${m.link}`);
    const headers = {};
    response.headers.forEach((v, k) => { headers[k] = v; });
    res.writeHead(response.status, headers).end(Buffer.from(await response.arrayBuffer()));
    return;
  }
  try {
    const fn = url.pathname.startsWith("/api/") && functions.find((f) => f.re.test(url.pathname));
    if (fn) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks);
      const request = new Request(url, { method: req.method, headers: req.headers, body });
      if (fn.background) { res.writeHead(202).end(); fn.mod.default(request).catch(() => {}); return; }
      const response = await fn.mod.default(request, {});
      const headers = {};
      response.headers.forEach((v, k) => { headers[k] = v; });
      // Browsers reject Secure cookies from plain-http non-localhost origins; localhost is fine.
      res.writeHead(response.status, headers);
      if (response.body) for await (const chunk of response.body) res.write(chunk);
      return res.end();
    }
    if (url.pathname.startsWith("/api/")) return res.writeHead(404, { "Content-Type": "application/json" }).end('{"error":"not found"}');
    let rel = url.pathname.startsWith("/img/menu/") ? url.pathname.replace("/img/menu/", "/images/menu/") : url.pathname;
    if (rel.endsWith("/")) rel += "index.html";
    const file = normalize(join(root, "public", rel));
    if (!file.startsWith(join(root, "public")) || !existsSync(file) || !statSync(file).isFile()) {
      // Like Netlify: unknown paths get public/404.html with status 404 and the site headers.
      const notFound = join(root, "public", "404.html");
      const headers = { "Content-Type": "text/html; charset=utf-8" };
      for (const r of headerRules) if (r.re.test(url.pathname)) Object.assign(headers, r.values);
      return res.writeHead(404, headers).end(existsSync(notFound) ? readFileSync(notFound) : "Not found");
    }
    const headers = { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" };
    for (const r of headerRules) if (r.re.test(url.pathname)) Object.assign(headers, r.values);
    res.writeHead(200, headers).end(readFileSync(file));
  } catch (e) {
    console.error(`[serve] ${req.method} ${url.pathname} failed: ${e?.message}`);
    if (!res.headersSent) res.writeHead(500).end("error"); else res.end();
  }
}).listen(PORT, () => console.log(`Local menu + console (fake GitHub/Claude/USDA/Supabase): http://localhost:${PORT}`));
