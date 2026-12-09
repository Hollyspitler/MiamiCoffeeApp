# Major food allergens and cross-contact

Sources (checked 2026-12-09):
- FDA, Food Allergies (the nine major allergens, FALCPA, FASTER Act, advisory statements): https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies
- FDA Food Code 2022 (written notification of major food allergens in unpackaged food, 3-602.12; allergen awareness of the person in charge, 2-103.11): https://www.fda.gov/food/fda-food-code/food-code-2022

## The nine major food allergens

Milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans and **sesame**. Sesame became the ninth under the **FASTER Act** (signed 2021-04-23), effective **2023-01-01**.

Our schema ids: `milk`, `eggs`, `fish`, `crustacean-shellfish`, `tree-nuts`, `peanuts`, `wheat`, `soybeans`, `sesame`.

## Packaged vs made-to-order

- **FALCPA** labeling ("Contains: …" or the allergen in the ingredient list) applies to packaged food with a label. That includes food the shop **packages and labels itself** for self-service (a grab-and-go pastry box).
- FDA's page notes FALCPA does **not** apply to food placed in a wrapper or container **in response to a customer's order** (a pastelito bagged at the counter). The menu is still where customers look, so we show allergens anyway.
- On a packaged label the **type** of tree nut (almond, pecan…), fish (bass, cod…) and crustacean (crab, shrimp…) must be named.

## Cross-contact and "may contain"

- **Cross-contact** is when an allergen gets into a food that shouldn't contain it (shared steam wand, tongs, oven tray).
- Advisory statements such as "may contain" or "made in a facility that also processes" are **voluntary**. FDA says they must be **truthful and not misleading** and are not a substitute for good manufacturing practice. Use them only for real, unavoidable cross-contact.
- Food Code 2022 asks food establishments to notify customers of major food allergens, and asks the person in charge to know them. Florida adopts the Food Code through its own rules; confirm the current version with DBPR (Division of Hotels and Restaurants).

## What this means for the app

- Show "Contains: milk, wheat, eggs" **in words**, never only an icon or colour.
- Show allergens on **options** (almond milk adds tree nuts; guava cold foam adds milk). A diet tag must not promise what a default option breaks.
- Show a shop-wide notice that matches what the kitchen really handles, for example: "We use milk, tree nuts (almond), wheat, eggs and sesame in our kitchen. Shared equipment means we can't guarantee any item is free of allergens. Please tell us about allergies when you order."
- Never call anything "allergen-free" or "safe for allergies".
