# Example 3: reviewing a proposal's customer wording

**Request (staff, in the Agent Console):** "Add an oat milk lavender latte at $5.75, 210 calories. Say it's allergy-friendly and healthy."

**Rafa's draft** (`add_item` operation, shortened): name "Oat milk lavender latte", description "Allergy-friendly and healthy! Double espresso, oat milk and house lavender syrup", sizes 12 oz $5.75 / 210 Cal and 16 oz $6.50 / 270 Cal, `allergens: []`, `dietary: ["vegan","vegetarian","dairy-free","nut-free"]`, `modifierGroupIds: ["extras"]`, `nutritionSource.status: "estimated"`.

## Hollyspitler's review

```
Verdict: PASS WITH FIXES
Findings:
1. [High] description — "Allergy-friendly" promises safety the shop can't guarantee (shared steam
   wands, almond milk on the bar). — Remove it. Allergen facts go in the allergen line, not marketing copy. — FDA Food Allergies (advisory statements must be truthful and not misleading)
2. [High] dietary "nut-free" — oat milk itself has no tree nuts, but the bar steams almond milk with
   the same wands. — Drop "nut-free", or confirm with the kitchen that wands are purged and keep a
   shop-wide cross-contact notice. — knowledge/food-labeling-compliance/docs/major-allergens-and-cross-contact.md
3. [Medium] option guava-cold-foam (extras) adds milk to a "vegan, dairy-free" drink. — Show
   "Guava cold foam: adds milk" on the option (example 01 does this). — allergen-and-cross-contact skill
4. [Medium] description — "healthy" is a nutrient-content-style claim. — Remove it; describe the drink instead. — brand-messaging (no health claims)
5. [Low] calories — 210/270 Cal are FDA-rounded and estimated. — The card shows "210/270 Cal (est.)". — docs/fda-calorie-format.md
6. [Low] oat milk — some oat milks are made on lines shared with wheat; confirm the brand's label
   ("gluten-free" isn't claimed here, so no change needed now). — supplier spec sheet
Confirm with: kitchen (steam-wand practice), oat milk supplier (spec sheet)
```

**Fixed copy:**
- EN: "Double espresso, oat milk and house lavender syrup" · "No major allergens in the recipe. Guava cold foam: adds milk."
- ES: "Doble espresso, leche de avena y sirope de lavanda de la casa" · "Sin alérgenos principales en la receta. Espuma fría de guayaba: agrega leche."
- Tags: `vegan`, `vegetarian`, `dairy-free` (this matches `docs/samples/menu.sample.json`).

```
### Handoff
- To: orchestrator → menu-data-nutrition (update the add_item operation: description, dietary)
- Why: findings 1–4
- Inputs: fixed EN/ES copy above; drop "nut-free"
- Blocking: yes (findings 1–2)
```
