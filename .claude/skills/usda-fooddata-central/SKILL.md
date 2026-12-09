---
name: usda-fooddata-central
description: "Estimate calories, sugar and caffeine for menu items from USDA FoodData Central (FDC): API key handling, endpoints, nutrient ids, rate limits, caching lookups in Netlify Blobs, CC0 credit, and returning results as an 'estimated' proposal. Use for the nutrition-estimate Function, recipe estimates, bulk re-estimate jobs and their tests."
---

# USDA FoodData Central

Sources: FDC API guide https://fdc.nal.usda.gov/api-guide (checked 2026-12-09), `docs/01` "Nutrition estimates", `docs/samples/estimate-nutrition.mjs`.

## API facts

- Base `https://api.nal.usda.gov/fdc/v1/`. Every request needs `api_key` (data.gov key). `DEMO_KEY`: 30 requests/IP/hour, 50/day, exploring only.
- Endpoints: `GET /food/{fdcId}` · `GET|POST /foods` (several ids) · `GET|POST /foods/list` · `GET|POST /foods/search` (`dataType` must be an **array**: `Foundation`, `SR Legacy`, `Survey (FNDDS)`, `Branded`, `Experimental`).
- **Rate limit 1,000 requests/hour/IP.** Over it: **HTTP 429** and the key is blocked for an hour. Read `X-RateLimit-Remaining`.
- **Keys found in a public repo get deactivated.** `USDA_FDC_API_KEY` lives only in Netlify env vars and is read only inside `nutrition-estimate`.
- Licence CC0 1.0. Credit "USDA FoodData Central" in the app's About/nutrition note.

## Nutrient ids we read

`1008` Energy (kcal) · `1003` Protein · `1004` Total fat · `1005` Carbohydrate · `2000` Total sugars · `1057` Caffeine (mg) · `1093` Sodium. Values are **per 100 g**.

## Estimating a recipe

1. Recipe = ingredients with grams (convert fl oz/tsp with the record's portion or the documented factors: 1 cup brewed coffee = 237 g, whole milk 30.5 g/fl oz, sugar 4.2 g/tsp).
2. Sum `per100g × grams / 100` for each nutrient. Round calories the FDA way (`fda-calorie-format`). Round sugar g and caffeine mg to integers.
3. Output `nutritionSource: { status: "estimated", method: "usda-fdc", fdcIds: [...] }`.
4. **Caffeine caveat:** FDC brewed coffee (40 mg/100 g) badly understates espresso and cold-brew concentrate. Use the roaster's figure and keep `estimated` until staff confirm.

## Rules

- Results are a **proposal** (diff on `data/menu.json`), never a direct write.
- Cache each `fdcId` record in Blobs store `fdc` (it rarely changes) so a 40-item re-estimate costs a few calls, not hundreds.
- `AbortSignal.timeout(8000)` on every fetch. On 429 or timeout, return what's done plus a clear "try again in an hour", never a fake value.
- Bulk re-estimates run as a background job (≤ 15 min, idempotent).
- Tests mock `fetch` with FDC-shaped JSON. No real network in tests.
