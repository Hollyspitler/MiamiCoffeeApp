// Example 2: our service-worker route table as a pure, testable function,
// plus the sw.js handlers that use it (shown, not run: they need a browser).
// Run: node knowledge/pwa-mobile-engineer/examples/02-sw-routing.mjs
// Facts: knowledge/pwa-mobile-engineer/docs/service-worker.md
import assert from "node:assert/strict";

export function strategyFor(url, method = "GET", origin = "https://menu.example") {
  const u = new URL(url, origin);
  if (method !== "GET" || u.origin !== origin) return "passthrough";               // don't touch
  if (/^\/(api\/(me|agents|nutrition)|console)(\/|$)/.test(u.pathname)) return "network-only"; // signed-in traffic: never cache
  if (u.pathname === "/api/availability") return "network-first";                  // sold out today
  if (u.pathname === "/data/menu.json") return "stale-while-revalidate";
  if (u.pathname === "/.netlify/images" || u.pathname.startsWith("/images/menu/")) return "photo-cache-first"; // bounded
  return "cache-first";                                                             // app shell, icons, CSS
}

const cases = {
  "/": "cache-first",
  "/styles.css": "cache-first",
  "/icons/icon-192.png": "cache-first",
  "/data/menu.json": "stale-while-revalidate",
  "/.netlify/images?url=/images/menu/cortadito.jpg&w=600&fm=webp": "photo-cache-first",
  "/api/availability": "network-first",
  "/api/agents/chat": "network-only",
  "/api/me": "network-only",
  "https://abcdefghijklmnopqrst.supabase.co/auth/v1/token?grant_type=password": "passthrough", // Supabase Auth: never touched
  "/api/nutrition/estimate": "network-only",
  "/console/": "network-only",
  "https://api.anthropic.com/v1/messages": "passthrough",
};
for (const [path, want] of Object.entries(cases)) assert.equal(strategyFor(path), want, path);
assert.equal(strategyFor("/api/agents/approve", "POST"), "passthrough");
assert.equal(strategyFor("/api/availability", "POST"), "passthrough", "sold-out writes are never cached");

// Photos are capped (~80 entries, oldest removed first): the trim step, as a pure function.
export const toEvict = (keysOldestFirst, max = 80) => keysOldestFirst.slice(0, Math.max(0, keysOldestFirst.length - max));
assert.deepEqual(toEvict(["a", "b", "c"], 2), ["a"]);
assert.deepEqual(toEvict(["a"], 80), []);
console.log(`OK: ${Object.keys(cases).length + 2} routes map to the right strategy; photo cache trims to 80`);

/* ---- sw.js (browser) ------------------------------------------------------
const VERSION = "menu-__MENU_VERSION__-__COMMIT_SHA__"; // replaced by scripts/build.mjs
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
  if (s === "cache-first" || s === "photo-cache-first") return cached ?? fromNet; // photo cache trimmed with toEvict()
  if (s === "stale-while-revalidate") { e.waitUntil(fromNet.catch(() => {})); return cached ?? fromNet; }
  return fromNet.catch(() => cached ?? Response.error());      // network-first
}
--------------------------------------------------------------------------- */
