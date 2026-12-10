# 0014. Square POS catalog sync (read-only, owner-approved proposals)

Date: 2026-12-10 · Status: **proposed** (owner asked for POS sync for the school pitch) · Deciders: owner · Owner: Holly

**Recommendation:** build a read-only Square catalog reader behind a `super_admin`-only Netlify Function that turns differences into a normal proposal. **Confidence:** Medium: the Square endpoint details below are partly unverified (see "What we still need to check"). **Decide by:** before any real Square account is connected.

## Context

A real café already has its items and prices in a POS. If the menu and the POS drift apart, customers see the wrong price or a missing item. D1/D5 say the menu changes only through an owner-approved proposal that edits `data/menu.json`. D10 says every Function checks token and role.

## Options

| | A. Read-only sync into proposals | B. Two-way sync (write to Square) | C. Do nothing |
|---|---|---|---|
| Monthly cost | $0 (Square Catalog API has no per-call fee; Netlify Free) | $0 | $0 |
| Risk | Low: never writes the live menu or Square; owner approves | High: a bug could change real prices at the till | none |
| Effort | Medium | High | none |
| Reversible? | Yes (delete the Function and env var) | Harder | n/a |

## Decision (proposed)

Option A. `POST /api/square-sync` (`netlify/functions/square-sync.mjs`): needs a valid Supabase token and `super_admin` (same gate as the console Functions). It reads the catalog with `SQUARE_ACCESS_TOKEN` (Netlify env var only, never in the repo; sandbox by default, `SQUARE_ENV=production` to switch) and compares names and prices with `data/menu.json`. The output is a list of schema-validated operations (`add_item`, `set_price`) returned as an **unsigned preview** and, through the normal proposal path, a signed proposal the owner approves. It never calls a Square write endpoint and never writes the live menu. New items arrive with estimated placeholder nutrition and "not yet reviewed by the owner" allergens; the allergen, labeling and tax review still applies. Without a token (demo/tests) it uses a bundled mock catalog.

## Risks and how they are reduced

- **Token exposure:** env var only; read inside the Function; never logged or returned. Use a Square sandbox token first; a production token needs read-only catalog scope (`ITEMS_READ`).
- **Wrong matches:** items match by normalised name; unmatched POS items become "add" proposals, never silent changes. Prices are converted from cents with a range check.
- **Abuse:** super_admin only; one upstream call per request (paged, capped at 5 pages).

## What we still need to check

Verified from Square's reference through search on 2026-12-10: `GET /v2/catalog/list` with a comma-separated `types` filter (`ITEM`), production host `connect.squareup.com`. **Unverified in this session** (developer.squareup.com could not be opened and search did not return them): the sandbox host `connect.squareupsandbox.com`, the `Square-Version` header value to pin, and the exact field paths `item_data.variations[].item_variation_data.price_money.amount` (cents) and the `cursor` paging field. The code reads those fields defensively and the mock follows the same shape. Re-check against https://developer.squareup.com/reference/square/catalog-api/list-catalog before connecting a real account.

## Docs to update if approved

`docs/setup.md` (env vars `SQUARE_ACCESS_TOKEN`, `SQUARE_ENV`), `docs/placeholders.md`, `docs/03-architecture.md` Functions table.
