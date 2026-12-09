# JSON Schema 2020-12 and Ajv

Sources (checked 2026-12-09):
- JSON Schema 2020-12: https://json-schema.org/draft/2020-12 and https://json-schema.org/understanding-json-schema/
- Ajv (draft 2020-12): https://ajv.js.org/json-schema.html#draft-2020-12 and https://ajv.js.org/options.html
- ajv-formats: https://ajv.js.org/packages/ajv-formats.html

## What matters for `data/menu.json`

- The schema declares `"$schema": "https://json-schema.org/draft/2020-12/schema"`. With Ajv, import the 2020 build: `import Ajv2020 from "ajv/dist/2020.js"`. The default `Ajv` class is draft-07 and won't compile a 2020-12 schema.
- `formats` such as `date` aren't checked unless you add `ajv-formats` (`addFormats(ajv)`).
- `additionalProperties: false` on every object catches typos (`calory`, `alergens`). Our schema uses it everywhere.
- `allErrors: true` reports every error, not just the first. Use it so a proposal gets one complete list.
- `strict: true` rejects unknown keywords in the schema itself. Our validator sets `strictRequired: false`, because `required` inside `if/then` is valid 2020-12 but trips Ajv's strict check.
- Compile once (`ajv.compile(schema)`) and reuse the function. Errors are on `validate.errors` with `instancePath` and `message`.

## What JSON Schema can't check (our semantic checks)

Unique ids, `categoryId` and `modifierGroupIds` that exist, `defaultOptionId` in the group, FDA rounding of calories, seasonal start ≤ end, and diet tags that conflict with option allergens. `docs/samples/validate-menu.mjs` runs these after the schema.

## Where validation runs

1. When an agent proposes a change (Function applies the operations to a copy and validates).
2. When the owner clicks Approve (against the current `main`).
3. In the build (`scripts/build.mjs`). A failure fails the deploy.
