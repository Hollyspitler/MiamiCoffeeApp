# Knowledge: Menu data and nutrition expert (`menu-data-nutrition`, Rafa)

`menu-data-nutrition` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [usda-fdc-api.md](docs/usda-fdc-api.md): USDA FoodData Central API: endpoints, key, limits, nutrient ids, licence
  - Source: https://fdc.nal.usda.gov/api-guide
- [json-schema-and-ajv.md](docs/json-schema-and-ajv.md): JSON Schema 2020-12 with Ajv, and the semantic checks a schema can't do
  - Sources: https://json-schema.org/draft/2020-12, https://ajv.js.org/json-schema.html
- [fda-calorie-format.md](docs/fda-calorie-format.md): FDA menu calorie rounding, formats and statements, and why one shop follows them voluntarily
  - Sources: https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11, https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements

## Worked examples (`examples/`)

- [01-estimate-from-fdc.mjs](examples/01-estimate-from-fdc.mjs): estimate a drink from FDC-shaped responses, cache by `fdcId`, FDA-round, return a `set_nutrition` proposal marked estimated. Run: `node knowledge/menu-data-nutrition/examples/01-estimate-from-fdc.mjs`. **Ran and passed 2026-12-09**
- [02-validate-proposal.mjs](examples/02-validate-proposal.mjs): apply `set_price` / `add_item` / `update_item` operations to the sample menu and validate with Ajv 2020 + semantic checks; a bad proposal returns its errors. Run: `node knowledge/menu-data-nutrition/examples/02-validate-proposal.mjs`. **Ran and passed 2026-12-09**
- [03-calorie-labels.mjs](examples/03-calorie-labels.mjs): FDA display formats for 1, 2 and 3+ sizes, option deltas and "est.". Run: `node knowledge/menu-data-nutrition/examples/03-calorie-labels.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Roaster caffeine figures, supplier spec sheets and staff confirmations can go here too. Start the file name with the date, e.g. `2027-01-15-roaster-caffeine.md`.
- Never store the USDA key, passwords, tokens or personal data. The repo is public.
