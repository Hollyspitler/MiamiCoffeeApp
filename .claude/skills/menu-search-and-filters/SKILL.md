---
name: menu-search-and-filters
description: "Build, design and test on-device menu search and filters: category, diet, 'contains none of' allergen chips, calorie and caffeine limits, hot/iced, available now, and a small deterministic EN/ES parser for queries like 'dairy-free drinks under 200 calories' or 'bebidas sin lácteos menos de 200 calorías'. No AI call. Use for search UI, parser rules, filter logic and their tests."
---

# Menu search and filters

Source: `docs/01` "Search and filters", `docs/05` section 3, `docs/samples/search-filter.mjs` (5 passing tests).

## Filters first

Category chips · diet chips (vegan, vegetarian, gluten-free, dairy-free, nut-free) · "contains none of" allergen chips · calorie slider · caffeine slider · hot / iced / frozen · available now (merges the Blobs sold-out map).

## Plain-language parser (deterministic, offline)

1. Normalise: lower-case, strip accents (`NFD` + remove marks), so "guayaba" matches "Guayaba".
2. Map known words to filters in EN and ES: `dairy-free`/`sin lácteos` → diet, `vegan`/`vegano` → diet, `under|below|menos de N cal|calorías` → `maxCal`, `decaf`/`descafeinado`, `iced`/`frío|helado`, category names.
3. Remaining words → free-text match on name and description in both languages.
4. Unknown words never throw. They fall through to text search.

## Filter semantics

- Use the **default build** (default options) and **any size**: "under 200 Cal" passes if one size qualifies, and the result names the sizes ("12 oz: 60 Cal").
- Diet filters trust the item's tags. Allergen exclusion checks `allergens` **and** `mayContain`.
- Hidden items and items outside their `seasonal` window never appear.

## Accessibility

Chips are `<button aria-pressed>`. Sliders have a `<label>` and value text ("Up to 200 calories"). The result count is announced with `aria-live="polite"`. "No results" suggests which filter to remove.

## Tests

Parser table (EN and ES give the same filters) · filter results on the sample menu (`docs/05` cases) · accents · empty query shows everything available.
