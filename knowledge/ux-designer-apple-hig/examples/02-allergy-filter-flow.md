# Example 2: "Is there something dairy-free under 200 calories?", worked through with HIG rules

Persona (from `customer-segmentation`, "Customers with allergies"): **Daniela, 31, Brickell**, milk allergy, ordering at the counter at 7:50 am with the line moving. She has 30 seconds and switches between English and Spanish.

## Flow

| Step | Screen state | HIG / WCAG rule applied |
|---|---|---|
| 1 | Opens the installed app → **Menu** tab, cards by category | Most important content first: name, price, Cal, allergens |
| 2 | Taps **Search** → filter chips: *Dairy-free*, *Under 200 Cal* | Familiar search pattern. Chips are toggle buttons with `aria-pressed`, 44 pt tall |
| 3 | Results update in place; "**1 item**" is announced | Polite live region (`role="status"`), no focus jump |
| 4 | Card: "Cuban cold brew · 12 oz $5.50 · 16 oz $6.00 · 24 oz $6.50 · 60-120 Cal (est.)" + "No major allergens in the recipe." | Allergens in words, not just an icon or colour. FDA range format for 3 sizes |
| 5 | Taps the card → **item sheet**: options show "Whole milk: adds milk", "Guava cold foam: adds milk" | Progressive disclosure. Option allergens shown where she chooses them |
| 6 | Sheet ends with the shop notice: "Shared equipment means we can't guarantee any item is free of allergens. Please tell us about allergies when you order." | Honest, plain wording (Hollyspitler reviews it) |
| 7 | Cold brew sold out today? Card says "**Sold out today**" and stays in the list | Text state, item still findable |
| 8 | Offline on the Metrorail? Last saved menu shows with "Availability may be out of date" | Honest state, nothing hidden |
| 9 | Switches to **Español**: chips, cards and notice change, `<html lang="es">` | WCAG 3.1.1. Same layout, no extra step |

## Copy table (EN / ES)

| Key | English | Español | Notes |
|---|---|---|---|
| `tab.menu` | Menu | Menú | One word (HIG tab labels) |
| `tab.search` | Search | Buscar | |
| `tab.info` | Info | Info | |
| `filter.dairyFree` | Dairy-free | Sin lácteos | Matches the `dairy-free` tag |
| `filter.under` | Under {n} Cal | Menos de {n} Cal | Any size qualifies |
| `results.count` | {n} items / 1 item | {n} productos / 1 producto | Live region |
| `results.none` | Nothing matches. Try removing a filter. | No hay resultados. Prueba quitando un filtro. | Offer the fix, not just the problem |
| `allergen.contains` | Contains: {list}. | Contiene: {list}. | Words for each of the nine allergens |
| `allergen.none` | No major allergens in the recipe. | Sin alérgenos principales en la receta. | Never "allergen-free" |
| `option.adds` | {option}: adds {list}. | {option}: agrega {list}. | |
| `soldout` | Sold out today | Agotado hoy | Text, not only a grey card |
| `offline.availability` | Availability may be out of date | La disponibilidad puede no estar actualizada | |
| `tax` | Prices don't include sales tax (7% in Miami-Dade). | Los precios no incluyen el impuesto sobre las ventas (7% en Miami-Dade). | Info tab and under the menu |

## States checked

Empty results · loading (skeleton cards, no spinner over 1 s) · menu failed (last saved menu) · availability failed (menu.json status) · offline · sold out · estimated nutrition ("est.") · 200% text (cards stack, nothing clipped).

```
### Handoff
- To: orchestrator → frontend-engineer (build the chips, live count and sheet) and food-labeling-compliance (review allergen and notice copy)
- Why: flow and copy are ready
- Inputs: this file; skills menu-search-and-filters, allergen-and-cross-contact
- Blocking: no
```
