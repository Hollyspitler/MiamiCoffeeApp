// Tiny static server for the fixture site (stands in for `netlify dev` in this example).
// /data/menu.json is served from docs/samples/menu.sample.json, so tests run on the schema-valid sample.
// /api/* returns 503 here on purpose: tests mock /api/availability with page.route().
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "site");
const menuFile = join(here, "../../../../docs/samples/menu.sample.json");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json" };
const port = Number(process.env.PORT ?? 4173);

createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path.startsWith("/api/")) { res.writeHead(503).end(); return; }
  if (path === "/data/menu.json") { res.writeHead(200, { "Content-Type": types[".json"] }).end(await readFile(menuFile)); return; }
  const file = normalize(join(root, path === "/" ? "index.html" : path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end("not found"); }
}).listen(port, () => console.log(`fixture on http://localhost:${port}`));
