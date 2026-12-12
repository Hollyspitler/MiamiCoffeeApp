# 2. Installability and offline use

## What makes it installable

| | Android (Chrome, Samsung Internet) | iPhone / iPad |
|---|---|---|
| HTTPS | Required (Netlify provides it) | Required |
| Manifest | Required: `name` or `short_name`, icons **192 and 512 px**, `start_url`, `display`/`display_override`, `prefer_related_applications` absent or false | Read for name, start URL and display |
| Icons | 192, 512, plus a 512 **maskable** | `<link rel="apple-touch-icon">` 180 × 180. Without it iOS uses a screenshot of the page |
| Install UI | Browser prompt or our button via `beforeinstallprompt` (Chromium only, "Limited availability" on MDN) | **No prompt.** Share → **Add to Home Screen** (any iOS browser from 16.4) |
| Display | `standalone` | Only `standalone` is supported (`minimal-ui` becomes a browser shortcut) |
| What you get | Chrome with Google Mobile Services and Samsung Internet build a **WebAPK** (real launcher icon, listed in Settings → Apps). Other browsers create shortcuts | A home-screen web app with **isolated storage**. Can be added more than once, and each install has its own storage |

Manifest for the menu:

```json
{
  "name": "Miami Coffee Co. Menu", "short_name": "Coffee Menu", "id": "/",
  "start_url": "/?source=pwa", "scope": "/", "display": "standalone",
  "background_color": "#FFF8F0", "theme_color": "#3B2416",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ],
  "shortcuts": [ { "name": "Drinks", "url": "/#drinks" }, { "name": "Food", "url": "/#food" } ]
}
```

Serve it as `/manifest.webmanifest` (`application/manifest+json`), linked from every page. The `id` matters on iOS: WebKit uses it to identify the app across devices.

iPhone users who aren't in standalone mode get a small dismissible hint: "Install: tap Share, then Add to Home Screen". Android users get an **Install app** button when `beforeinstallprompt` fires.

## Offline and weak café Wi-Fi

A service worker is **not** required to install on current Chrome, but we need one for offline. Service workers need HTTPS (or `localhost`). New versions install in the background and **wait** until old pages close, unless `skipWaiting()` is called.

### What gets cached, and how

| Resource | Strategy (web.dev) | Why |
|---|---|---|
| App shell (`/`, CSS, JS, icons, manifest, fonts) | Pre-cache on install, **cache first** | Opens instantly, even offline |
| `/data/menu.json` | **Stale-while-revalidate** | Shows the saved menu instantly and fetches the new one in the background |
| Menu photos (`/.netlify/images?...`) | **Cache first**, capped at ~160 entries (the bigger menu has 113 drawings), oldest removed first | Photos are the heaviest part. Keep them, but bounded |
| `/api/availability` (sold-out today) | **Network first**, fall back to cache with "Availability may be out of date" | Freshness matters, and it must still work offline |
| `/api/me`, `/api/agents/*`, `/api/nutrition/*`, `/console/*`, `/vendor/*`, any request with an `Authorization` header | **Network only, never cached** | Console data and tokens never go in a cache (Agent Console, D8–D10) |
| Supabase (`https://<project>.supabase.co/*`: sign-in, token refresh, password reset, profile reads) | **Not intercepted at all**: the service worker ignores every cross-origin request | Auth requests and tokens must never touch a cache, and the worker must not break sign-in |

### Updating the cache when the menu changes

1. `data/menu.json` has a `menuVersion` (`2026-12-09.1`). The build writes it, plus the commit SHA, into `sw.js` as the cache name, e.g. `menu-2026-12-09.1-abc123`.
2. Every approved menu commit → new deploy → **new `sw.js` bytes** → the browser installs the new worker.
3. On `activate`, delete every cache that isn't the current name.
4. The page shows "**Menu updated — tap to refresh**" when a new worker is waiting. Tapping calls `skipWaiting()` and reloads. No surprise reloads while someone is reading.
5. `/sw.js` is served with `Cache-Control: no-cache` so update checks aren't blocked by the HTTP cache.

Stale-while-revalidate on `menu.json` means even before the new worker activates, the **next** open shows the new menu.

### Customers never sign in

Only the Agent Console at `/console/` has sign-in (Supabase Auth, email + password or Google; doc 03 and D8–D10). The customer menu works with no account, never loads supabase-js and never calls Supabase. In the service worker the first rule is: if the request's origin isn't ours, `return` without calling `respondWith`, so the browser handles it normally. Then `/console/*`, `/vendor/*` and console `/api/*` calls go straight to the network. The console's own session lives in `localStorage`, so the Safari 7-day storage rule below just means the owner signs in again.

### Storage limits and eviction (MDN)

- Quotas are per origin and large (Chrome up to ~60% of disk, Safari about 60% for browser apps on iOS 17+). Our cache is a few MB.
- Storage is "best-effort" by default and can be evicted under storage pressure, least recently used first. `navigator.storage.persist()` can ask for persistent storage. Safari and Chrome decide automatically, Firefox may prompt.
- **Safari deletes script-written storage (including the Cache API) for sites with no user interaction in 7 days of browser use** (when cross-site tracking prevention is on). MDN doesn't say whether home-screen apps are exempt. Design for it: the app must work from the network on first open after a long gap, and caching is a bonus.
- Wrap cache writes in try/catch for `QuotaExceededError`, and call `navigator.storage.estimate()` in a debug view.

## When you'd need a native wrapper (Capacitor) instead

Capacitor is a "cross-platform native runtime": it runs the same web code inside a native iOS/Android app and reaches native SDKs through plugins.

| Need | PWA is enough? |
|---|---|
| Install from browser, offline menu, bilingual, fast | **Yes** |
| Push notifications ("seasonal special is back") | **Mostly.** iOS 16.4+ supports Web Push for **home-screen** web apps after a user gesture. Not in Safari tabs |
| A listing in the App Store / Google Play | **No**, so use Capacitor (or a native app) |
| Native-only features (NFC loyalty tap, Apple/Google Wallet passes, background location, deep OS integration) | **No**, so use Capacitor plugins |
| iOS install prompt / avoiding the 7-day storage eviction | **No.** Only a native app avoids those web limits |

**Recommendation:** stay a PWA for v1. The menu needs none of the native-only features. Revisit Capacitor if the shop wants an App Store presence or Wallet/NFC loyalty. The web code would carry over.

## Sources

- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- MDN, Web app manifest: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
- MDN, `beforeinstallprompt`: https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event
- MDN, Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- MDN, Storage quotas and eviction criteria: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria
- web.dev, Learn PWA: Installation: https://web.dev/learn/pwa/installation · Serving (caching strategies): https://web.dev/learn/pwa/serving
- Chrome, Revisiting installability criteria: https://developer.chrome.com/blog/update-install-criteria
- WebKit, Web Push for Web Apps on iOS and iPadOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Capacitor docs: https://capacitorjs.com/docs

## Recipe-change alerts (proposed, ADR 0018)

Saved items and their allergen snapshots live in the customer's localStorage. When the service worker refreshes `/data/menu.json` or the app returns to the foreground, the page compares them and shows a banner, plus a system notification only if the customer opted in (the permission is asked only when they tap "Turn on recipe-change alerts"). Alerts appear when the app is opened or refreshed. **True background push (Web Push, VAPID) is not implemented**; see `docs/decisions/0018-recall-alerts-on-device-no-background-push.md`. The photo cache cap is 160 entries because the menu now has 113 drawings.
