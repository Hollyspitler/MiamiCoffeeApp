// Service worker source. scripts/build.mjs writes public/sw.js from this file, filling in the cache
// name (menu-<menuVersion>-<sha>-<hash>) and the app-shell list. Strategies: docs/02 "What gets cached".
/* eslint-env serviceworker */
const CACHE = "__CACHE_NAME__";
const SHELL = ["__SHELL__"];
const DATA = ["/data/menu.json", "/data/site.json", "/data/team.json"]; // built from the repo; kept fresh in the background
const PHOTOS = "menu-photos"; // kept across versions, capped
const PHOTO_MAX = 160;

// <strategy>
function strategyFor(url, method, origin) {
  const u = new URL(url, origin);
  if (method !== "GET" || u.origin !== origin) return "passthrough";
  if (/^\/(api\/(me|agents|nutrition)|console|vendor)(\/|$)/.test(u.pathname)) return "network-only";
  if (u.pathname === "/api/availability") return "network-first";
  if (u.pathname.startsWith("/api/")) return "network-only";
  if (/^\/data\/(menu|site|team)\.json$/.test(u.pathname)) return "stale-while-revalidate";
  if (u.pathname === "/.netlify/images" || u.pathname.startsWith("/img/menu/") || u.pathname.startsWith("/images/menu/")) return "photo-cache-first";
  return "cache-first";
}
// </strategy>

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...DATA])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== PHOTOS) await caches.delete(k);
    await self.clients.claim();
  })());
});

// The page asks to switch only after the customer taps "Menu updated — tap to refresh".
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const s = strategyFor(event.request.url, event.request.method, self.location.origin);
  if (s === "passthrough" || s === "network-only") return; // browser default: straight to the network
  event.respondWith(respond(event, s));
});

async function put(cacheName, req, res) {
  try {
    if (res.ok) await (await caches.open(cacheName)).put(req, res);
  } catch {
    // QuotaExceededError or similar: caching is a bonus, the app still works from the network.
  }
}

async function respond(event, s) {
  const req = event.request;
  if (s === "cache-first") {
    const hit = await caches.match(req, { ignoreSearch: new URL(req.url).pathname === "/" });
    if (hit) return hit;
    const res = await fetch(req);
    event.waitUntil(put(CACHE, req, res.clone()));
    return res;
  }
  if (s === "stale-while-revalidate") {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req, { cache: "no-cache" }).then(async (res) => { await put(CACHE, new Request(new URL(req.url).pathname), res.clone()); return res; });
    if (hit) { event.waitUntil(fresh.catch(() => {})); return hit; }
    return fresh;
  }
  if (s === "network-first") {
    try {
      const res = await fetch(req, { cache: "no-store" }); // really the network, not the HTTP cache

      event.waitUntil(put(CACHE, req, res.clone()));
      return res;
    } catch (err) {
      const hit = await caches.match(req);
      if (!hit) throw err;
      const headers = new Headers(hit.headers);
      headers.set("X-From-Cache", "1"); // the page shows "Availability may be out of date"
      return new Response(await hit.blob(), { status: hit.status, headers });
    }
  }
  // photo-cache-first, bounded: oldest entries removed first.
  const cache = await caches.open(PHOTOS);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  event.waitUntil((async () => {
    await put(PHOTOS, req, res.clone());
    const keys = await cache.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - PHOTO_MAX))) await cache.delete(k);
  })());
  return res;
}

// Recipe-change notifications (recall alerts) are shown by the page through this registration. Tapping one opens the menu.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if ("focus" in c) { await c.focus(); return; }
    await self.clients.openWindow(event.notification.data?.url ?? "/#menu");
  })());
});
