---
name: netlify-blobs-availability
description: "Handle 'sold out today' as runtime state in Netlify Blobs: the availability store keyed by shop-local date, strong consistency, super_admin-only writes with a log, the GET/POST /api/availability contract, merging over menu.json status, and offline fallback. Also covers the jobs and fdc stores. Use for any sold-out feature, Blobs store, its UI or its tests."
---

# Netlify Blobs: availability and other stores

Sources: Netlify Blobs https://docs.netlify.com/build/data-and-storage/netlify-blobs/ · `docs/03` "Sold out today" (checked 2026-12-09).

## Stores

| Store | Key | Value | Consistency |
|---|---|---|---|
| `availability` | shop day, e.g. `2026-12-09` (`America/New_York`) | `{ "<itemId>": { "soldOut": true, "by": "Ana", "at": "…" } }` | **strong** |
| `jobs` | job id | `{ status, progress, result \| error, updatedAt }` | strong |
| `fdc` | FDC id | cached FDC record | eventual is fine |

Blobs hold **operational state only**. The menu itself stays in `data/menu.json`.

## Contract

- `GET /api/availability` → `{ date: "YYYY-MM-DD", items: { <itemId>: { soldOut, by, at } } }` for today (shop date). The client ignores a `date` that isn't today. The Function sets `Cache-Control: public, max-age=30` itself (custom headers don't apply to Function responses).
- `POST /api/availability` `{ itemId, soldOut }`: `super_admin` (auth gate, D10; a future `staff` role if the owner adds it) + `Origin` check. Validates `itemId` against the built menu. Logs `by` (the verified user id) and `at`. No owner approval: it's operational, not a code or menu change (D5, D10).
- `getStore({ name: "availability", consistency: "strong" })`. Last write wins. Use `onlyIfMatch` with the ETag if two staff could race.

## Rules

- The key is the **shop's** date, computed with `Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" })`, so tomorrow starts fresh and a phone in another zone gets the same day.
- The app merges today's map over `availability.status` from `menu.json`. "Sold out today" is text on the card, and the item stays listed.
- Offline or failed fetch: show the cached map with "Availability may be out of date" (service worker network-first).
- Limits: key ≤ 600 bytes, store name ≤ 64 bytes. Plan availability on Netlify Free is **still open** (`docs/README.md`). Confirm before relying on it.
- Tests mock the store. Cover: new day = empty map, unknown item 400, no session 401, bad Origin 403.
