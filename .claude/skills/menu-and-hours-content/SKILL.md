---
name: menu-and-hours-content
description: "Own the menu.json and hours.json schema and content for Miami Coffee Co.: items, prices, iced, hot, featured and dietary tags, bilingual names, opening hours and holiday changes. Use for any menu, price or hours change, including console proposals."
---

# Menu and hours content

## `public/menu.json`

```json
{
  "updated": "2026-12-09",
  "currency": "USD",
  "sections": [
    { "id": "espresso", "name": { "en": "Espresso & Cuban coffee", "es": "Espresso y café cubano" },
      "items": [
        { "id": "cortadito", "name": { "en": "Cortadito", "es": "Cortadito" },
          "description": { "en": "Espresso with steamed sweetened milk", "es": "..." },
          "price": 3.75, "tags": ["hot", "featured"], "dietary": [] }
      ] }
  ]
}
```

Tags: `iced`, `hot`, `featured` (eligible for the drink pick), `seasonal`. Dietary: `vegan`, `dairy-free-option`, `gluten-free`, `contains-nuts`. Never make health claims.

## `public/hours.json`

```json
{ "timezone": "America/New_York",
  "weekly": { "mon": [["07:00","18:00"]], "...": [] },
  "exceptions": [ { "date": "2026-12-25", "closed": true, "note": { "en": "Closed for Christmas", "es": "Cerrado por Navidad" } } ] }
```

## Rules

- Prices are numbers (not strings), positive, two decimals. Every item has `en` and `es` names.
- Placeholder content is marked `"draft": true` until the owner confirms the real menu.
- The drink pick needs at least two `featured` items in each of `iced` and `hot`.
- Any change: valid JSON, schema check passes, `qa-engineer` smoke test, and the owner sees the diff before Approve.
