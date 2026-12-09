# FDA calorie formats for menus (21 CFR 101.11)

Sources (checked 2026-12-09):
- 21 CFR 101.11: https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11
- FDA, Menu Labeling Requirements: https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements

## Does it apply to us?

The rule covers restaurants that are part of a chain of **20 or more locations** with the same name and substantially the same menu, plus businesses that **voluntarily register** with FDA (Form 3757). One shop isn't covered. We follow the formats **voluntarily** for clarity and **don't register** (registering would make the rule binding).

## Rounding

- Up to and including 50 calories: nearest **5**.
- Above 50 calories: nearest **10**.
- The validator warns when a stored calorie value isn't rounded this way.

## Formats

| Case | Format | Example |
|---|---|---|
| One size | number + "Cal" or "Calories" | `70 Cal` |
| Two sizes | slash between the two values | `210/270 Cal` |
| Three or more sizes | range, lowest to highest | `60-120 Cal` |
| Option that changes calories | show on the option | `Oat milk +10 Cal` |

"Cal" (with a capital C) is allowed in the rule. Calories go next to the name or price, in type no smaller than the name or price.

## Statements on the menu

1. "2,000 calories a day is used for general nutrition advice, but calorie needs vary."
2. "Additional nutrition information available upon request."

Spanish (our translation, not FDA text): "Se usan 2,000 calorías al día como guía general de nutrición, pero las necesidades calóricas varían." and "Hay más información nutricional disponible a pedido."

## Estimates

The rule requires a reasonable basis (nutrient databases such as USDA FDC are allowed). We show "est." next to calories whose `nutritionSource.status` is `estimated`.
