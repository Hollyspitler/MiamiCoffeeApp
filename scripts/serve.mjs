// Local server for development and the e2e tests: serves public/ with the same headers as
// netlify.toml and runs the real Function handlers, with in-memory Blobs and FAKE GitHub, Claude and
// USDA (tests/fakes.mjs). Nothing leaves this machine. For real services use `netlify dev`.
// Run: npm run build && npm run serve   → http://localhost:4173
// Local-only sign-in: staff password "local-staff-password", owner passphrase "local owner passphrase".
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { randomBytes } from "node:crypto";
import { useMemoryStores } from "../netlify/functions/_lib/stores.mjs";
import { setGitHubFetch } from "../netlify/functions/_lib/github.mjs";
import { setClaudeClientFactory } from "../netlify/functions/_lib/claude.mjs";
import { setFdcFetch } from "../netlify/functions/_lib/fdc.mjs";
import { hashSecret } from "../netlify/functions/_lib/passwords.mjs";
import { fakeGitHub, fakeClaude, fakeFdc } from "../tests/fakes.mjs";

const root = new URL("..", import.meta.url).pathname;
const PORT = Number(process.env.PORT ?? 4173);

// Local, throwaway values only (never real secrets). Lower scrypt cost keeps startup fast.
process.env.SESSION_SECRET = randomBytes(32).toString("hex");
process.env.STAFF_PASSWORD_HASH = await hashSecret("local-staff-password", { n: 2 ** 14 });
process.env.OWNER_PASSPHRASE_HASH = await hashSecret("local owner passphrase", { n: 2 ** 14 });
process.env.ANTHROPIC_API_KEY = "local-fake";
process.env.GITHUB_TOKEN = "local-fake";
process.env.GITHUB_REPO = "local/fake";
process.env.USDA_FDC_API_KEY = "local-fake";
// Fresh fakes; POST /__reset (this local server only) starts over so e2e runs don't affect each other.
function resetFakes() {
  useMemoryStores();
  setGitHubFetch(fakeGitHub().fetch);
  setClaudeClientFactory(() => fakeClaude({ delayMs: 15 }).client);
  setFdcFetch(fakeFdc().fetch);
}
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
    if (!file.startsWith(join(root, "public")) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end("Not found");
    const headers = { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" };
    for (const r of headerRules) if (r.re.test(url.pathname)) Object.assign(headers, r.values);
    res.writeHead(200, headers).end(readFileSync(file));
  } catch (e) {
    console.error(`[serve] ${req.method} ${url.pathname} failed: ${e?.message}`);
    if (!res.headersSent) res.writeHead(500).end("error"); else res.end();
  }
}).listen(PORT, () => console.log(`Local menu + console (fake GitHub/Claude/USDA): http://localhost:${PORT}`));
