---
name: allergen-and-cross-contact
description: "Record and show allergens truthfully: the nine major food allergens (including sesame since 2023), 'Contains' lines in words, separate truthful 'May contain' cross-contact lines, option allergens (almond milk adds tree nuts), diet-tag wording, the menu-wide allergen notice in EN and ES, and when FALCPA labels apply to packaged grab-and-go. Use for any item, option, filter, notice or review that touches allergens or diet tags."
---

# Allergens and cross-contact

Sources: FDA Food Allergies https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies (checked 2026-12-09) · `docs/01` "Allergens and disclaimers" · `docs/05` accessibility table.

## Facts

- **Nine major allergens:** milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans, **sesame** (FASTER Act, signed April 23, 2021, effective **January 1, 2023**). Schema ids: `milk`, `eggs`, `fish`, `crustacean-shellfish`, `tree-nuts`, `peanuts`, `wheat`, `soybeans`, `sesame`.
- **FALCPA labels** apply when the shop **packages and labels** food itself (grab-and-go pastries in labelled boxes: "Contains wheat, milk, and eggs."). They don't apply to food wrapped after the customer orders. Packaged labels name the **type of tree nut** (almond, pecan) and the species of fish or shellfish.
- **Cross-contact** = an allergen getting into a food unintentionally. "May contain" statements are **voluntary**, only for unavoidable cross-contact, never a substitute for good practice, and must be **truthful**.

## How the app shows it

1. Item card: **"Contains: milk, wheat, eggs"** as text, in the item's allergen order. Never icons or colour alone (WCAG 1.4.1).
2. A separate labelled line **"May contain: tree nuts (shared equipment)"** from `mayContain`, only where true.
3. Each option shows what it adds: "Almond milk +$0.75 · contains tree nuts (almond)". `removesAllergens` (oat milk replacing dairy) updates the built drink.
4. Diet chips say what they mean: "Made without dairy ingredients", plus help text: "Severe allergy? Please talk to our staff before ordering."
5. Menu-wide notice (EN + ES), matched to what the kitchen really handles. Draft: "We handle milk, eggs, wheat, soy, tree nuts, peanuts and sesame in our kitchen. We can't guarantee any item is free of allergens. Please tell us about allergies before you order."

## Review checklist

- [ ] Every ingredient's allergens are on the item, including syrups, sauces, toppings and foams.
- [ ] `mayContain` is backed by a real shared-equipment fact, not added "to be safe".
- [ ] No "allergen-free", "safe for allergies" or health claims.
- [ ] Diet tags match the **default build**. Options that break them are labelled.
- [ ] Spanish allergen words checked: leche, huevo, pescado, mariscos crustáceos, frutos secos (de árbol), maní, trigo, soya, ajonjolí.
- [ ] Any packaged item has a FALCPA "Contains" statement on the physical label.

Planning guidance. Confirm the notice wording with the owner and, for packaged food, a food-law professional.
