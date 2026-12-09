---
name: service-worker-caching
description: "Write and test the Miami Coffee Shop Menu service worker: pre-cache the app shell, stale-while-revalidate for /data/menu.json, bounded cache-first for menu photos, network-first for /api/availability, never cache staff or agent routes, and version the cache by menuVersion + commit SHA with a 'Menu updated — tap to refresh' prompt. Use for offline, caching or update behaviour."
---

# Service worker caching

Source: `docs/02-installability-and-offline.md`.

## Routes

| Request | Strategy |
|---|---|
| App shell (`/`, CSS, JS, icons, manifest, fonts) | Pre-cache on install, **cache first** |
| `/data/menu.json` | **Stale-while-revalidate** |
| Menu photos (`/.netlify/images?…`, `/img/menu/*`) | **Cache first**, capped ≈ 80 entries, oldest removed first |
| `/api/availability` | **Network first**, cached fallback with "Availability may be out of date" |
| `/api/me`, `/api/agents/*`, `/api/nutrition/*`, `/console/*`, `*.supabase.co` | **Network only. Never cached** |
| Non-GET, cross-origin | Don't intercept |

## Lifecycle and versioning

1. Cache name = `menu-<menuVersion>-<shortSha>`, written into `sw.js` by the build. Every deploy changes `sw.js` bytes, so the browser installs the new worker.
2. `activate`: delete every cache that isn't the current name. `clients.claim()`.
3. When a new worker is **waiting**, show "Menu updated — tap to refresh". Tap → `skipWaiting()` → reload. No surprise reloads.
4. `/sw.js` is served `Cache-Control: no-cache`.

## Rules

- Wrap cache writes in try/catch (`QuotaExceededError`). Safari can evict script storage after 7 days without interaction, so the app must work from the network on a cold start.
- `sw.js` is **not** console-editable (D5). Changes go through Claude Code with review.
- Test offline in Playwright (`context.setOffline(true)`) and on a real phone.
