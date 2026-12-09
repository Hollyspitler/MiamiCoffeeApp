---
name: menu-content
description: "Write and maintain the customer-facing content of data/menu.json for Miami Coffee Co.: categories, item names and descriptions in EN and ES, sizes and prices, temperature, tags (featured, new, seasonal, staff-pick), modifier groups and options, photos with EN/ES alt text, and draft vs confirmed content. Use for any menu item, price or option change, including console proposals."
---

# Menu content

Source: `docs/01` data model, `docs/samples/menu.sample.json`. Structure and validation rules are in `menu-schema-and-validation`.

## An item, in short

```json
{ "id": "lavender-latte", "categoryId": "espresso",
  "name": { "en": "Oat milk lavender latte", "es": "Latte de lavanda con leche de avena" },
  "description": { "en": "Double espresso, oat milk and house lavender syrup", "es": "Doble espresso, leche de avena y sirope de lavanda de la casa" },
  "temperature": ["hot", "iced"],
  "sizes": [ { "id": "12oz", "label": { "en": "12 oz", "es": "12 oz" }, "volumeFlOz": 12, "price": 5.75, "calories": 210, "caffeineMg": 128, "sugarG": 22 },
             { "id": "16oz", "label": { "en": "16 oz", "es": "16 oz" }, "volumeFlOz": 16, "price": 6.5, "calories": 270, "caffeineMg": 192, "sugarG": 29 } ],
  "allergens": [], "dietary": ["vegan", "vegetarian", "dairy-free"],
  "modifierGroupIds": ["extras"], "tags": ["new", "seasonal"],
  "availability": { "status": "available", "seasonal": { "start": "2026-12-01", "end": "2027-02-28" } },
  "nutritionSource": { "status": "estimated", "method": "recipe-calculation", "estimatedAt": "2026-12-09" } }
```

(From `docs/samples/menu.sample.json`, which validates. Photo omitted here.)

## Writing rules

- Names as Miami says them: *cafecito, colada, cortadito, café con leche, pastelito, croqueta*. Descriptions say what's in it, in under ~12 words, no health claims.
- Every size has its own price, calories, caffeine and sugar. Options carry `priceDelta`, per-size `calorieDelta`, and any `allergens` they add.
- Diet tags describe the **default build**. Milk is an optional group where an item is dairy-free by default.
- Photos: `/images/menu/<item-id>.<ext>`, EN and ES alt describing what's shown ("Tall glass of dark cold brew over ice").
- The schema rejects unknown fields, so there is no `draft` flag: say "draft" in the proposal summary and keep `nutritionSource.status: "estimated"` until the owner confirms the real menu, prices and roaster figures.

## Any change

Through `propose_menu_change` operations (console) or a reviewed commit (Claude Code). Then: schema valid, `menuVersion` bumped, `food-labeling-compliance` review for calories/allergens/tags, `qa-engineer` smoke test, owner sees the diff before Approve.
