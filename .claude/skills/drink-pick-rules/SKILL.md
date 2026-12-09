---
name: drink-pick-rules
description: "Maintain and test pickDrink, the pure function that turns Miami weather into an iced or hot drink pick with an alternative and a plain-language reason, using menu items tagged iced or hot. Use when changing thresholds, drink choices, wording, or when the pick looks wrong."
---

# Drink pick rules

`pickDrink(weather, now, menu) → { style, drink, alt, reason }`. A pure function in `netlify/functions/_lib/pickDrink.ts`, unit-tested.

## Rules (first match wins; thresholds are named constants)

| # | Condition | Style |
|---|---|---|
| 1 | feels ≥ 90 °F (NWS Extreme Caution) | iced + "stay hydrated" |
| 2 | thunderstorm (95–99) and feels < 85 | hot |
| 3 | feels < 68 | hot |
| 4 | rain now (51–67, 80–82) or rain chance ≥ 60 %, and feels < 80 | hot |
| 5 | feels ≥ 80 | iced |
| 6 | local hour < 10 and feels < 78 | hot |
| 7 | otherwise | iced |

`feels` = `current.apparent_temperature`, because Miami humidity makes air temperature misleading. Hour is in `America/New_York`.

## Choosing the drink

- Pick from `menu.json` items tagged `iced` or `hot` and `featured`. Rotate by date so the pick changes daily. Never hard-code names.
- Always return `alt` in the other style ("Prefer hot? Try a cortadito").
- `reason` is short, true and local: "It feels like 91° in Miami — cold brew it is." English and Spanish.
- No weather (API failed) → default iced pick, `reason: "Today's pick"`, no weather claim.

## Changing a rule

1. Say why (customer feedback, sales data from `coffee-business-advisor`).
2. Update the constant and the table in `docs/01-use-case-and-drink-pick.md`.
3. Update the unit-test table, including boundaries (exactly 68 / 80 / 90) and the null case.
