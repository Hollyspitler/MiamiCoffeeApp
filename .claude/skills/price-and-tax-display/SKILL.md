---
name: price-and-tax-display
description: "Store and display menu prices correctly for Miami-Dade: whole cents, USD via Intl.NumberFormat in EN and ES, prices shown before tax (pricesIncludeTax false), the 'Prices don't include sales tax (7% in Miami-Dade)' line, option price deltas, and the resort-tax and Florida §212.07 caveats. Use for any price change, price display, tax wording or review."
---

# Price and sales-tax display

Sources: Florida Statutes §212.07 http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0200-0299/0212/Sections/0212.07.html · FL DOR GT-800035 https://floridarevenue.com/forms_library/current/gt800035.pdf · FL DOR DR-15DSS 2026 https://floridarevenue.com/Forms_library/current/dr15dss_26.pdf · `docs/01` "Prices and sales tax" (checked 2026-12-09).

## Facts

- Restaurant sales, including to-go food and drinks, are taxed at **6% state + county surtax**. Miami-Dade surtax is **1%**, so **7%** in most of Miami-Dade.
- Some resort-tax cities (e.g. Miami Beach) add a local food-and-beverage tax. **Confirm the shop's address** with the city and an accountant.
- §212.07(2): the dealer adds the tax and states it separately. §212.07(4): don't advertise that the dealer absorbs the tax (narrow exceptions). We found no "tax included" route for coffee-shop menus.

## Decision (doc 01)

`pricesIncludeTax: false`. Show prices before tax, plus one line (EN/ES):
"Prices don't include sales tax (7% in Miami-Dade)." · "Los precios no incluyen el impuesto sobre las ventas (7% en Miami-Dade)."

## Rules

- Prices are JSON numbers in whole cents (`5.75`, never `"5.75"` or `5.749`). Never do money math in floats for totals: work in integer cents, then format.
- Format with `new Intl.NumberFormat(locale, { style: "currency", currency: "USD" })`. Both `en-US` and `es-US` give `$5.75`.
- Show the price for **each size**. Options show their delta: "+$0.75".
- No "tax included", "free", or crossed-out prices without the owner's decision.
- Screen readers hear "$5.75". Don't split the dollar sign into its own element.

Planning guidance, not tax advice. The shop's accountant confirms the rate and wording before launch.
