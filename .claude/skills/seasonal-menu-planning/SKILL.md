---
name: seasonal-menu-planning
description: "Plan seasonal and limited-time menu items for Miami Coffee Co. and set them up in data/menu.json: availability.seasonal start/end windows, daysOfWeek, seasonal and new tags, event features, and 'Back soon' behaviour after a window ends. Use when adding, timing or retiring seasonal specials. Carried over from Experts21."
---

# Seasonal menu planning

Carried over from Experts21, adapted to the menu app.

## Calendar (dates change every year: mark them "to verify")

| Period | What happens | Menu focus |
|---|---|---|
| Nov–Apr | Peak season, most visitors | Signature Miami drinks featured, tourist-friendly descriptions |
| Early Dec | Miami Art Week / Art Basel | One featured special, tagged `seasonal` |
| Nov–Dec holidays | Nochebuena, Christmas | Holiday pastries and drinks (e.g. coquito-inspired, no alcohol) |
| Late Mar | Miami Open, Music Week | Limited-time cold drink |
| Early May | F1 Miami Grand Prix | Event special |
| Sept 15–Oct 15 | Hispanic Heritage Month | Latin specialty drinks from different origins |

## How a seasonal item works in the data

- `availability.seasonal: { "start": "2026-12-01", "end": "2026-12-14" }` (shop-local dates). Outside the window the item is hidden or shows "Back soon" per Wren's design.
- `daysOfWeek` for weekend-only items. `tags: ["seasonal"]` (and `"new"` for first runs).
- Full nutrition and allergens like any item. Limited time doesn't mean less labeling.
- "Sold out today" for running out on the day is runtime state in Blobs, not a menu edit.

## Steps

1. List the next 3 months' periods and events.
2. Propose items with prices, sizes and tags. Hand nutrition to `menu-data-nutrition` and labeling to `food-labeling-compliance`.
3. Submit one proposal with all window changes (one build, not several).
