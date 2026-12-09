---
name: service-worker-caching
description: "Design and review the Miami Coffee Co. service worker: app-shell pre-cache, per-route caching strategies, never caching owner APIs, and a cache version bumped on every deploy. Use for offline behaviour, stale content bugs or any change to sw.js."
---

# Service worker caching

## Routes

| Request | Strategy |
|---|---|
| App shell (`/`, CSS, JS, icons, manifest) | Pre-cache on install, **cache-first** |
| `/menu.json`, `/hours.json` | **Stale-while-revalidate** |
| `/api/weather` | **Network-first**, cached fallback shown as "as of 9:15 am" |
| `/api/auth*`, `/api/agents*`, `/console*` | **Network only. Never cache** |
| Anything else cross-origin | Don't intercept |

## Lifecycle

1. `install`: `caches.open('mcc-<version>')` → `addAll(shell)`.
2. `activate`: delete every cache whose name isn't the current version. `clients.claim()`.
3. `fetch`: route by URL pathname as above. Only handle `GET`.

## Versioning

- `<version>` = short commit SHA, injected at build. Every deploy produces a new cache, so customers never get stuck on an old menu.
- `/sw.js` is served with `Cache-Control: no-cache` (`netlify.toml`).
- Optional: show "New version available — refresh" when a new worker is waiting.

## Rules

- `sw.js` is **not** in the agent-console allowlist. Changes go through Claude Code with review.
- Test offline in Playwright (`context.setOffline(true)`) and on a real phone.
