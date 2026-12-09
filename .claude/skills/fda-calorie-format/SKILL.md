---
name: fda-calorie-format
description: "Show calories the FDA menu-labeling way (21 CFR 101.11), followed voluntarily by a single shop: rounding to 5/10, '150/210 Cal' for two sizes, '60-120 Cal' ranges, beverages without ice, the 2,000-calorie and 'additional nutrition information' statements, and 'est.' markers for estimated values. Use when storing, displaying, testing or reviewing calories."
---

# FDA calorie format

Sources: 21 CFR 101.11 https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11 · FDA Menu Labeling Requirements https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements · `docs/01` (checked 2026-12-09).

**Coverage:** the rule binds chains with **20+ locations**. Miami Coffee Co. is one shop, so it's **voluntary**. We don't register with the FDA (Form 3757 would make it binding), but we follow the format so the menu is consistent and ready if the shop grows. Planning guidance, not legal advice.

## Rules we apply

| Rule | Example |
|---|---|
| Round: nearest **5** up to 50 cal, nearest **10** above 50 | 47 → 45, 48 → 50, 64 → 60, 215 → 220 |
| One size | `70 Cal` |
| Two sizes or flavours | `150/210 Cal` (slash) |
| Three or more | `60-120 Cal` (range, min-max) |
| Beverages | Full cup **without ice**, unless a standard ice fill is used routinely |
| Placement | Next to the name or price, type no smaller than the name or price. Word "Calories" or "Cal" |
| Statements (EN + ES) | "2,000 calories a day is used for general nutrition advice, but calorie needs vary." · "Additional nutrition information available upon request." |
| Written nutrition set | calories, total fat, saturated fat, trans fat, cholesterol, sodium, total carbs, sugars, fiber, protein (the `nutrition` object) |

## House rules

- Store **rounded** integers in `data/menu.json`. The validator warns on unrounded values.
- Option deltas: `calorieDelta` per size. Show "Oat milk +$0.75 · +15 Cal". Recompute the total then round.
- Estimated values show `≈ 210 Cal (est.)` with a link: "Estimated from USDA data, being confirmed." **Never** shown as confirmed.
- Screen readers get "210 calories", not "210 Cal".
- A `200 Cal` filter passes when **any size** qualifies, and the result says which sizes.

## Check

`fdaRound(kcal)` = `kcal <= 50 ? round(kcal/5)*5 : round(kcal/10)*10`. Table-driven tests: one, two and three sizes, estimated, with an option, both statements present in EN and ES.
