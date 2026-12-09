# 5. Testing and accessibility

## What to test

| Layer | Tool | Covers |
|---|---|---|
| Menu data | Ajv (JSON Schema 2020-12) + semantic checks + `node:test` | `data/menu.json` is valid, with no contradictions. Runs in every build |
| Display logic | Vitest / `node:test` | Price, calorie and caffeine formatting per size and option, estimated labels, sold-out merge, filters |
| Functions | Vitest + mocked `fetch` | availability, auth, chat streaming, jobs, nutrition, approve |
| End-to-end | Playwright (phone viewports) + axe | Browse, search, filter, language switch, offline, console flow |
| Real devices | iPhone + Android | Install, offline, VoiceOver, TalkBack |

## 1. Menu data validates against the schema

Already working in `docs/samples/` (run 2026-12-09):

- `node validate-menu.mjs` → **VALID** (4 items), with warnings for estimated nutrition and options that break an item's diet tag.
- `npm test` → **14/14** negative tests pass: vegan+milk, dairy-free+milk, gluten-free+wheat, nut-free+tree-nut "may contain", unknown allergen ("nuts"), missing Spanish, fractional cents, non-integer calories, confirmed nutrition without who/when, USDA estimate without FDC ids, photo outside `/images/menu/`, missing Spanish alt, tax-included prices, and typo'd fields.

In the app: run the same validator **in the build** (fails the deploy), **at proposal** and **at Approve** (doc 04).

## 2. Prices, calories and caffeine display correctly

Table-driven unit tests:

| Case | Expected |
|---|---|
| Single size, 70 cal | "70 Cal" |
| Two sizes, 210 / 270 | "210/270 Cal" (FDA slash format) |
| Three sizes, 60 / 80 / 120 | "60-120 Cal" (FDA range format) |
| Price 5.5 | "$5.50" in EN and ES (`Intl.NumberFormat`, USD) |
| Oat milk on 16 oz (+$0.75, +15 cal) | "$7.25 · 285 Cal" |
| Almond milk option | Shows "contains tree nuts" next to the option |
| `nutritionSource.status = estimated` | "≈ 210 Cal (est.)" and an explanation link. **Never shown as confirmed** |
| Caffeine with extra shot | Base + 64 mg |
| Sold out today (Blobs) over `available` (JSON) | "Sold out today" badge, not orderable-looking, still listed |
| Seasonal window passed | Hidden, or "Back soon" per design |
| Calories not FDA-rounded in JSON | Build warning (validator) |
| Menu statements present | "2,000 calories a day…" and "Additional nutrition information available upon request." in EN and ES |
| Tax line | "Prices don't include sales tax (7% in Miami-Dade)" |

## 3. Search and filters

- Parser unit tests (EN and ES): "dairy-free drinks under 200 calories" → `{diet:[dairy-free], category:drinks, maxCal:200}`. "bebidas sin lácteos menos de 200 calorías" gives the same. "iced vegan" → `{temp:iced, diet:[vegan]}`. Unknown words fall through to text search.
- Filter tests on the sample menu (`docs/samples/search-filter.mjs`, **5/5 pass**): "dairy-free drinks under 200 calories" → **cold brew only** (12/16/24 oz: 60/80/120 Cal). At 220, the **lavender latte's 12 oz (210 Cal)** joins. "iced vegan" → lavender latte and cold brew. "guayaba" (no accent needed) → the pastelito.
- **Any size counts.** Results say which sizes qualify.
- e2e: typing, chips and sliders update results, the result count is announced (`aria-live="polite"`), and "no results" suggests removing a filter.

## 4. Offline and updates (e2e + real devices)

- Load once → `context.setOffline(true)` → reload → the menu and cached photos render. Availability shows "may be out of date".
- Change `menuVersion` → new `sw.js` → "Menu updated — tap to refresh" appears, and tapping shows the new item.
- Never-cached routes: `/api/staff/*`, `/api/agents/*` hit the network even when a cache exists.

## 5. Agent Console tests

- Staff password → staff session. Staff can chat but **Approve asks for the owner passphrase**, and a wrong passphrase means zero GitHub calls.
- A proposal that breaks the schema (e.g. a vegan item with milk) gets an **error back to the agent** and no approve card.
- An approve with a tampered file, an expired signature or a moved `main` → rejected (409 for moved `main`), with no writes.
- Code-path proposals (`public/app.js`) are rejected by the allowlist.
- The 429 from rate limits is shown kindly ("Too many messages — wait a minute").
- Background job: 202 → polling → result. Retries don't duplicate work.

## Accessibility (WCAG 2.2 AA)

| Need | How |
|---|---|
| **Screen-reader-friendly item cards** | Each item is an `<article>` with an `<h3>` name. Sizes in a small table or `<dl>` ("12 oz, $5.75, 210 calories, 128 milligrams caffeine"). "Sold out today" is text in the card. The whole card isn't a single giant link |
| **Allergens not by colour or icon alone** (HIG: "Convey information with more than color alone") | "Contains: milk, wheat, eggs" as text. Any icon has the word next to it. "May contain" is a separate labelled line |
| **Alt text for food photos** (W3C decision tree) | Informative photos: short description of what's shown ("Tall glass of dark cold brew over ice"), in EN **and** ES (schema-required). Purely decorative images: `alt=""`. Don't repeat the item name only |
| **Colour contrast** | Text ≥ 4.5:1, large text and UI ≥ 3:1. Check both light and dark mode and text over photos. Price and allergen text get no "muted" grey below 4.5:1 |
| **Readable text sizes** (HIG: iOS default 17 pt, minimum 11 pt, allow 200% enlargement) | Body ≥ 17 px in `rem`. Nothing under 11 px. Layout reflows at 320 px and 200% zoom. Never disable pinch-zoom |
| **Correct `lang`** (MDN `lang`, WCAG 3.1.1/3.1.2) | `<html lang="en">` or `"es"` follows the language switch. Mixed content, e.g. an untranslated item name, gets its own `lang`. Screen readers then pronounce each correctly |
| **Touch targets** | ≥ 44 × 44 px (HIG default) for chips, size buttons, the language switch |
| **Filters** | Chips are buttons with `aria-pressed`. Sliders have labels and value text ("Up to 200 calories"). Result count is announced politely |
| **Motion** | Respect `prefers-reduced-motion` |
| **Numbers read well** | "128 mg caffeine" in the visual text, `aria-label`/visually hidden text "128 milligrams of caffeine" if needed. Prices as "$5.75" |

**Automated:** axe via `@axe-core/playwright` with tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` on menu, item detail, filters (open), search results, language = es, offline state and the console. Include one test that injects a known violation, so a broken scan can't pass silently. **Manual:** VoiceOver on iPhone and TalkBack on Android for one full browse → filter → item flow in each language. Automated tools miss many issues.

## Sources

- JSON Schema 2020-12: https://json-schema.org/draft/2020-12/json-schema-validation · Ajv: https://ajv.js.org/json-schema.html
- 21 CFR 101.11 (calorie formats, statements): https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11
- Playwright: emulation https://playwright.dev/docs/emulation · mocking https://playwright.dev/docs/mock · accessibility testing https://playwright.dev/docs/accessibility-testing
- W3C WCAG 2.2: https://www.w3.org/TR/WCAG22/ · alt-text decision tree: https://www.w3.org/WAI/tutorials/images/decision-tree/
- Apple HIG Accessibility (contrast, text sizes, colour): https://developer.apple.com/design/human-interface-guidelines/accessibility
- MDN `lang`: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang · `Intl.NumberFormat`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat
