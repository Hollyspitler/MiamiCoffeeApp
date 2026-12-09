---
name: menu-schema-and-validation
description: "Keep data/menu.json valid against data/menu.schema.json (JSON Schema 2020-12, Ajv) plus the semantic checks a schema can't express: unique ids, references, FDA calorie rounding, diet and allergen contradictions, estimated-nutrition labels. Use for any menu edit, schema change, proposal operation, build step or test that touches menu data."
---

# Menu schema and validation

Source: `docs/01-use-case-and-menu-data-model.md`, `docs/samples/` (schema, sample, validator, 14 negative tests). `data/menu.json` is the **single source of truth**.

## The three gates (doc 04)

1. **At proposal:** the chat Function applies the agent's operations to `data/menu.json` at `baseSha`, then validates. Errors go back to the agent as a `tool_result` with `is_error: true`. Nothing reaches the owner.
2. **At Approve:** re-validate the signed result (never trust the browser).
3. **In the build:** `scripts/build.mjs` validates again. Any error fails the deploy, so the live site stays on the last good version.

## What the schema enforces

- `schemaVersion`, `menuVersion` (`YYYY-MM-DD.n`, bumped on every change), `currency: "USD"`, `pricesIncludeTax: false`, `locales: ["en","es"]`.
- Every customer string is `{ "en": …, "es": … }`. Photos live under `/images/menu/` with EN **and** ES `alt`.
- Prices are numbers in whole cents (`multipleOf: 0.01`). Calories, caffeine and sugar are integers ≥ 0.
- `allergens` and `mayContain` use only the nine ids: `milk`, `eggs`, `fish`, `crustacean-shellfish`, `tree-nuts`, `peanuts`, `wheat`, `soybeans`, `sesame`.
- Diet contradictions are rejected: vegan + milk/eggs/fish/shellfish, dairy-free + milk, gluten-free + wheat, nut-free + tree nuts/peanuts (also in `mayContain`).
- `nutritionSource`: `estimated` with `method: usda-fdc` needs `fdcIds`. `confirmed` needs `confirmedBy` and `confirmedAt`.
- `additionalProperties: false`, so typo'd fields fail.

## Semantic checks (validator code, not schema)

Unique ids · `categoryId` and `modifierGroupIds` exist · calories FDA-rounded (`fda-calorie-format`) · warn when a modifier breaks the item's diet tag (almond milk on a "nut-free" drink) · warn on estimated nutrition (the UI must label it).

## Steps for any change

1. Change the data through operations (`add_item`, `update_item`, `remove_item`, `set_price`, `set_nutrition`, `add_modifier_option`, `add_image`), never a whole-file rewrite.
2. Bump `menuVersion`.
3. Run the validator (`cd docs/samples && npm run validate`, or the app's `scripts/build.mjs`) and the tests. Fix every error, read every warning.
4. A schema change needs a new negative test, a `schemaVersion` bump and `software-architect` review. `data/menu.schema.json` is **not** console-editable (D5).

## Output

`VALID | INVALID`, error list (JSON pointer · rule · fix), warning list, `menuVersion` before → after.
