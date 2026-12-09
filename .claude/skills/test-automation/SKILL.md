---
name: test-automation
description: "Write and run automated tests for the Miami Coffee Shop Menu: menu schema negatives, display logic (prices, FDA calorie formats, allergens, estimated labels, sold-out merge), search and filters, Functions with mocked fetch and Blobs, Playwright phone e2e with offline, and axe. Use when adding or changing code, fixing a bug, or checking a release."
---

# Test automation

Plan: `docs/05-testing-and-accessibility.md`. Working starting point: `docs/samples/` (19 passing tests).

## Layout

```
tests/data/        schema negatives + semantic checks on data/menu.json
tests/unit/        format (price, calories, caffeine), allergen lines, sold-out merge, search parser, allowlist, hmac, session
tests/functions/   each Function with fetch and Blobs mocked
tests/e2e/         Playwright (iPhone and Pixel viewports) + axe
```

## Must-have cases

- Schema: the 14 negatives in `docs/samples/test-schema.mjs` (vegan + milk, missing Spanish, fractional cents, estimate without `fdcIds`…).
- Display: "70 Cal", "210/270 Cal", "60-120 Cal", "$5.50" in EN and ES, oat milk on 16 oz "$7.25 · 285 Cal", almond milk shows "contains tree nuts", estimated shows "≈ … (est.)", extra shot +64 mg, both FDA statements and the tax line in EN and ES.
- Availability: Blobs sold-out over JSON `available` → "Sold out today". New shop day → empty map. Unknown item 400, no session 401, bad Origin 403.
- Search: EN and ES parse to the same filters, accents ignored, any size qualifies, results name the sizes.
- Nutrition Function: FDC JSON mocked, 429 → clear message, no fake values.
- Console auth (D8–D11): every console Function → 401 `auth_required` with no/expired/forged token, 403 `not_super_admin` for a `user`, 403 `cross_origin`, 503 `auth_unavailable` when Supabase is down (never 200); Approve with `aal1` → 403 `mfa_required` and zero GitHub calls; `GET /api/availability` stays public. Use the offline patterns in `knowledge/supabase-auth-engineer/examples/` (fake JWKS + `getClaims`, PGlite for `profiles.sql`). Invalid operations → `is_error` back to the agent. Tampered, expired or moved `main` → rejected (409), no writes. `public/app.js` path rejected. 429 shown kindly. Background job retries don't duplicate work.
- e2e: browse → filter → item, language switch sets `lang`, offline reload shows the menu and cached photos, "Menu updated — tap to refresh".
- axe tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, plus one test that injects a known violation so a broken scan can't pass silently.

## Rules

- No real network: mock USDA, Anthropic and GitHub, and our own `/api/*` in e2e with `page.route`.
- A bug fix comes with a test that failed before it.
- Tests and config are **not** console-editable. They change through Claude Code with review.
