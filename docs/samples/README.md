# Menu schema samples

Worked, tested samples for [01-use-case-and-menu-data-model.md](../01-use-case-and-menu-data-model.md).

| File | What it is |
|---|---|
| [menu.schema.json](menu.schema.json) | JSON Schema 2020-12 for `data/menu.json`: bilingual text, sizes with price/calories/caffeine/sugar, the nine major allergens, "may contain", dietary tags with contradiction checks, modifiers with price and per-size calorie deltas, availability and seasonal windows, photos with EN/ES alt text, nutrition source (estimated or confirmed) |
| [menu.sample.json](menu.sample.json) | A valid sample: cortadito, oat milk lavender latte (the "$5.75, 210 calories" example), cold brew in three sizes, guava pastelito (sold out) |
| [validate-menu.mjs](validate-menu.mjs) | Ajv validation plus checks a schema can't express (unique ids, references, FDA calorie rounding, options that break a diet tag, estimated nutrition) |
| [test-schema.mjs](test-schema.mjs) | 14 negative tests proving the schema rejects the mistakes that matter |
| [estimate-nutrition.mjs](estimate-nutrition.mjs) | Recipe × USDA FoodData Central per-100 g values → FDA-rounded calories, sugar, caffeine, marked "estimated" |
| [search-filter.mjs](search-filter.mjs) | On-device EN/ES query parser + filter ("dairy-free drinks under 200 calories"), 5 tests |

```bash
cd docs/samples
npm install
npm run validate   # VALID: 4 items, 3 modifier groups (+ warnings to act on)
npm test           # 19 tests: schema negatives + search/filter
npm run estimate   # USDA-based estimate demo
```

Last run 2026-12-09: all passing. Nutrition values in the sample are **examples**, not the shop's confirmed figures.
