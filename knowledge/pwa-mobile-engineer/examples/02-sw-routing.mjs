// Example 2: our service-worker route table as a pure, testable function,
// plus the sw.js handlers that use it (shown, not run: they need a browser).
// Run: node knowledge/pwa-mobile-engineer/examples/02-sw-routing.mjs
// Facts: knowledge/pwa-mobile-engineer/docs/service-worker.md
import assert from "node:assert/strict";

export function strategyFor(url, method = "GET", origin = "https://miamicoffee.example") {
  const u = new URL(url, origin);
  if (method !== "GET" || u.origin !== origin) return "passthrough";          // don't touch
  if (/^\/(api\/(auth|agents)|console)(\/|$)/.test(u.pathname)) return "network-only"; // owner traffic: never cache
  if (u.pathname === "/api/weather") return "network-first";
  if (u.pathname === "/menu.json" || u.pathname === "/hours.json") return "stale-while-revalidate";
  return "cache-first";                                                        // app shell, icons, CSS
}

const cases = {
  "/": "cache-first",
  "/styles.css": "cache-first",
  "/icons/icon-192.png": "cache-first",
  "/menu.json": "stale-while-revalidate",
  "/api/weather": "network-first",
  "/api/agents/chat": "network-only",
  "/api/auth/login": "network-only",
  "/console/": "network-only",
  "https://api.open-meteo.com/v1/forecast": "passthrough",
};
for (const [path, want] of Object.entries(cases)) assert.equal(strategyFor(path), want, path);
assert.equal(strategyFor("/api/agents/approve", "POST"), "passthrough");
console.log(`OK: ${Object.keys(cases).length + 1} routes map to the right strategy`);

/* ---- sw.js (browser) ------------------------------------------------------
const VERSION = "mcc-__COMMIT_SHA__";               // replaced at build time
const SHELL = ["/", "/styles.css", "/app.js", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const s = strategyFor(e.request.url, e.request.method, self.location.origin);
  if (s === "passthrough" || s === "network-only") return;   // browser default
  e.respondWith(handle(e, s));
});
async function handle(e, s) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(e.request);
  const fromNet = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
  if (s === "cache-first") return cached ?? fromNet;
  if (s === "stale-while-revalidate") { e.waitUntil(fromNet.catch(() => {})); return cached ?? fromNet; }
  return fromNet.catch(() => cached ?? Response.error());      // network-first
}
--------------------------------------------------------------------------- */
