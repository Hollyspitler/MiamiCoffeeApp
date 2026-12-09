# Service worker: lifecycle, caching, updates

Sources (checked 2026-12-09):
- MDN, Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- web.dev, Learn PWA: Serving (caching strategies): https://web.dev/learn/pwa/serving

## Basics (MDN)

- Service workers only run over **HTTPS**. `localhost` counts as secure for development.
- Register from the page with feature detection:
  ```js
  if ("serviceWorker" in navigator) {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  }
  ```
  The default scope is the folder the worker file is in, so keep `sw.js` at the site root.
- **install** is always the first event. Fill caches there (`event.waitUntil(caches.open(...).then(c => c.addAll([...])))`). If install fails, the worker does nothing.
- **activate**: after a first install it activates without waiting. Pages opened earlier aren't controlled until reload unless the worker calls `clients.claim()`.
- **Updates:** a new version installs in the background and **waits** until no page uses the old one. `self.skipWaiting()` asks to activate immediately.
- Delete old caches in `activate`, since `waitUntil` blocks other events until it finishes:
  ```js
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k !== CURRENT).map(k => caches.delete(k)));
  ```
- Cache contents stay until you clear them. **Clone responses before caching** (`response.clone()`), because a body can be read only once.
- `event.respondWith(...)` in the `fetch` handler supplies the response.

## Strategies (web.dev)

| Strategy | Behaviour | Best for |
|---|---|---|
| Cache first | Cache, then network if missing | Speed over freshness: app shell, icons |
| Network first | Network, then cache if it fails | Freshness over speed: `/api/availability` (sold out today) |
| Stale while revalidate | Serve cache, refresh in the background. New version shows on the next request | `/data/menu.json` |
| Network only | Network or error | Signed-in traffic: `/api/me`, `/api/agents/*`, `/api/nutrition/*`, `/console/*`. Cross-origin Supabase Auth calls (`https://<ref>.supabase.co`) pass through untouched |
| Cache only | Cache or error. Must be pre-cached in `install` | Fully pre-cached assets |

web.dev notes that pre-cached assets update only when the worker changes and a new `install` runs, which is why our cache name includes the `menuVersion` and the commit SHA (`menu-2026-12-09.1-abc123`). Menu photos use cache first with a cap of about 80 entries.

See `examples/02-sw-routing.mjs` for our route table as a tested function.
