# Showing prices and sales tax in Miami-Dade

Sources (checked 2026-12-09):
- Florida DOR, Discretionary Sales Surtax rates 2026 (DR-15DSS): https://floridarevenue.com/Forms_library/current/dr15dss_26.pdf
- Florida Statutes §212.07 (collection; separately stated tax): http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0200-0299/0212/Sections/0212.07.html
- Florida DOR, Sales and Use Tax on Restaurants and Catering (GT-800035): https://floridarevenue.com/forms_library/current/gt800035.pdf
- Florida House bill analysis HB 1221 (2025), local food and beverage taxes: https://flsenate.gov/Session/Bill/2025/1221HB/Analyses/h1221b.IAS.PDF

## The rate

- State sales tax: **6%**. Miami-Dade County discretionary surtax: **1%** (0.5% transit + 0.5% hospital). Total **7%** in most of the county.
- Some cities (for example Miami Beach, Surfside, Bal Harbour) add a **resort tax** on food and drink served for consumption on premises. If the shop is in one of them, the line changes. Confirm with a CPA for the shop's exact address.

## Display rule for the app

- `pricesIncludeTax: false` in `menu.json`. Show prices **before tax**, in USD, with `Intl.NumberFormat` ("$5.75").
- Show once per page, near the prices: "Prices don't include sales tax (7% in Miami-Dade)." Spanish: "Los precios no incluyen el impuesto sobre las ventas (7% en Miami-Dade)."
- §212.07 requires the tax to be **separately stated** on the receipt when it's charged on top; the POS handles that. If the owner ever wants tax-included prices, the receipt must say tax is included, and every price in `menu.json` changes. That's a `decision-memo`, not a menu edit.

Planning guidance, not tax advice: the owner confirms with a Florida CPA.
