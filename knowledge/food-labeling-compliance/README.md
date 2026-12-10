# Knowledge: Food labeling and allergen compliance (`food-labeling-compliance`, Hollyspitler)

`food-labeling-compliance` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a rule that may have changed. Everything here is planning guidance: confirm legal and tax questions with a Florida attorney or CPA, the FDA or the Florida DOR.

## Reference notes (`docs/`)

- [major-allergens-and-cross-contact.md](docs/major-allergens-and-cross-contact.md): the nine major allergens (sesame since 2023), FALCPA for packaged food, advisory "may contain" statements, Food Code allergen notification, what the app shows
  - Sources: https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies, https://www.fda.gov/food/fda-food-code/food-code-2022
- [fda-menu-labeling-single-shop.md](docs/fda-menu-labeling-single-shop.md): who 21 CFR 101.11 covers (20+ locations), why one shop follows it voluntarily and doesn't register, the formats and statements
  - Sources: https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11, https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements
- [miami-dade-sales-tax-display.md](docs/miami-dade-sales-tax-display.md): 6% + 1% = 7%, resort-tax cities, prices before tax and the tax line, §212.07
  - Sources: Florida DOR DR-15DSS and GT-800035, Florida Statutes §212.07 (links in the file)

## Worked examples (`examples/`)

- [01-allergen-statement.mjs](examples/01-allergen-statement.mjs): "Contains" / "May contain" and option changes, in words, in English and Spanish. Run: `node knowledge/food-labeling-compliance/examples/01-allergen-statement.mjs`. **Ran and passed 2026-12-09**
- [02-labeling-audit.mjs](examples/02-labeling-audit.mjs): audit a menu for diet tags broken by default or optional options, unknown allergens, the tax setting and FDA rounding, with a PASS / PASS WITH FIXES / BLOCK verdict. Run: `node knowledge/food-labeling-compliance/examples/02-labeling-audit.mjs`. **Ran and passed 2026-12-09**
- [03-wording-review.md](examples/03-wording-review.md): a full review of "add an oat milk lavender latte… say it's allergy-friendly and healthy"

## Adding to this folder

- The kitchen's real allergen list, supplier spec sheets and the CPA's answer on the tax line belong here. Start the file name with the date, e.g. `2027-01-15-kitchen-allergens.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
