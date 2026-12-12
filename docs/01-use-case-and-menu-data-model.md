# 1. Use case and menu data model

## The use case

**Miami Coffee Shop Menu** is the digital menu for Miami Coffee Co.: an installable web app (PWA) on Netlify. Customers browse drinks, food and seasonal specials. Each item shows:

- name, description and photo,
- price **for each size**,
- calories, caffeine (mg) and sugar per size,
- allergens and dietary tags (vegan, vegetarian, gluten-free, dairy-free, nut-free),
- milk and add-on options with their extra cost and calories,
- whether it's available today or sold out.

Customers can **search**, **filter by category or diet** ("dairy-free drinks under 200 calories"), and switch between **English and Spanish**.

The menu belongs to the shop, so it lives in the repo as a versioned **`data/menu.json`** with a documented **JSON Schema**. It's the single source of truth. Missing nutrition values are estimated from **USDA FoodData Central** through a Netlify Function, stored in the menu file, and marked **"estimated"** until staff confirm them.

Out of scope for v1: ordering, payments, accounts, loyalty.

## The data model

The full schema is in [`samples/menu.schema.json`](samples/menu.schema.json) (JSON Schema 2020-12) and a valid sample is in [`samples/menu.sample.json`](samples/menu.sample.json). `samples/validate-menu.mjs` checks both: Ajv plus the rules a schema can't express. `samples/test-schema.mjs` has 14 negative tests. All of it was run on 2026-12-09: sample **VALID**, tests **14/14 pass**.

### Top level

| Field | Why |
|---|---|
| `schemaVersion` | Lets the app and validators reject a menu written for another schema |
| `menuVersion` (`2026-12-09.1`) | Bumped on every change. The service worker cache keys off it (doc 02) |
| `currency: "USD"`, `pricesIncludeTax: false` | Prices are shown before tax (see "Prices and sales tax" below) |
| `locales: ["en","es"]` | Every customer-facing string is `{ "en": …, "es": … }`, required by the schema |
| `categories[]` | `id`, bilingual `name`, `order` |
| `modifierGroups[]` | Shared option sets (milk, extras) with min/max selection |
| `items[]` | The menu |

### Item

| Field | Notes |
|---|---|
| `id`, `categoryId` | kebab-case ids. References are checked by the validator |
| `name`, `description` | Bilingual |
| `photo` | `src` must be under `/images/menu/`. **`alt` in both languages** (W3C: an informative image gets a short description of what it shows). `width`/`height` stop layout shift |
| `temperature` | `hot`, `iced`, `frozen` |
| `sizes[]` | Each size has its own `price`, `calories`, `caffeineMg`, `sugarG`, optional `volumeFlOz`, and optional full `nutrition` (the FDA "available upon request" set: total/saturated/trans fat, cholesterol, sodium, carbs, fiber, protein, plus sugars) |
| `allergens[]` | The **nine major allergens**: `milk`, `eggs`, `fish`, `crustacean-shellfish`, `tree-nuts`, `peanuts`, `wheat`, `soybeans`, `sesame` |
| `mayContain[]` | Truthful cross-contact warnings (shared equipment), shown as a separate line |
| `dietary[]` | `vegan`, `vegetarian`, `gluten-free`, `dairy-free`, `nut-free`. **The schema rejects contradictions**: vegan + milk/eggs/fish/shellfish, dairy-free + milk, gluten-free + wheat, nut-free + tree nuts/peanuts (including in `mayContain`) |
| `modifierGroupIds[]` | Which option groups apply |
| `tags[]` | `featured`, `new`, `seasonal`, `staff-pick` |
| `availability` | `status` (`available` / `sold-out` / `hidden`) as the build-time default, optional `seasonal {start, end}` window and `daysOfWeek`. The live "sold out today" flag lives in Netlify Blobs (doc 03) |
| `nutritionSource` | `status: estimated \| confirmed`, `method: usda-fdc \| supplier-spec \| lab-analysis \| recipe-calculation`. USDA estimates must cite `fdcIds`. Confirmed values must say `confirmedBy` and `confirmedAt` |

### Modifier option

`priceDelta` (USD), `calorieDelta` (an object with a `default` plus per-size values, because a pump of syrup adds more to a 16 oz than a 12 oz), optional `caffeineMgDelta` (extra shot), `allergens` it adds (almond milk → tree nuts) and `removesAllergens` (oat milk replaces dairy).

**An item's dietary tags describe its default build.** The validator warns when an option breaks a tag (a "nut-free" cold brew that offers almond milk). The UI must show the option's own allergens next to it, e.g. "Almond milk +$0.75 · contains tree nuts".

### Second allergy group: other ingredients and sensitivities (added 2026-12-10)

Beyond the nine FDA major allergens, the menu can tag 16 more things a coffee-shop customer may avoid: `gluten`, `coconut`, `corn`, `sulfites`, `mustard`, `celery`, `lupin`, `cocoa`, `cinnamon`, `caffeine`, `alcohol`, `gelatin`, `honey`, `banana`, `avocado`, `strawberry` (schema `$defs.sensitivity`). Optional fields: `sensitivities` and `mayContainSensitivities` on an item; `sensitivities`, `mayContainSensitivities` and `removesSensitivities` on a modifier option. `wheat` stays a major allergen and wheat items also list `gluten`. A `gluten-free` tag can't carry `gluten` in either list. These tags are drafted from recipes and are **not owner-reviewed** until `allergensReviewed` is set. Sources and wording rules: `knowledge/food-labeling-compliance/docs/other-ingredients-and-sensitivities.md`.

`weatherPicks` (optional, top level, D13 proposed): the owner's pick per kind of Miami weather (`hot`, `warm`, `mild`, `cool`, `rain`), each `{ itemId, note }` pointing at an existing item.

## Nutrition estimates from USDA FoodData Central

Source: FDC API guide, https://fdc.nal.usda.gov/api-guide (checked 2026-12-09)

- Base URL `https://api.nal.usda.gov/fdc/v1/`. Every request needs an **`api_key`** (free signup, linked from the guide). `DEMO_KEY` is for exploring only (30 requests/IP/hour, 50/day).
- **Rate limit: 1,000 requests per hour per IP by default.** Going over returns **HTTP 429** and blocks the key for an hour. Watch the `X-RateLimit-Limit` and `X-RateLimit-Remaining` headers.
- Endpoints: `GET /food/{fdcId}`, `GET|POST /foods` (several ids), `GET|POST /foods/list` (paged, abridged), `GET|POST /foods/search` (`query`, `dataType` as an array: `Foundation`, `SR Legacy`, `Survey (FNDDS)`, `Experimental`, `Branded`).
- Licence: public domain, **CC0 1.0**. No permission is needed, but credit FoodData Central as the source.
- Nutrient ids we use (read from FDC records): **1008 Energy (kcal)**, 1003 Protein, 1004 Total fat, 1005 Carbohydrate, **2000 Total sugars**, **1057 Caffeine (mg)**, 1093 Sodium.
- Reference values (per 100 g): brewed coffee (FDC 171890) 1 kcal and **40 mg caffeine**. 1 cup = 237 g. Whole milk (171265) 61 kcal, 5.05 g sugars, 1 fl oz = 30.5 g. Granulated sugar (169655) 387 kcal, 1 tsp = 4.2 g.

**How estimation works:** a recipe (ingredients + grams) × FDC per-100 g values, summed, then calories **FDA-rounded**. `samples/estimate-nutrition.mjs` does this. Cold brew 12 oz (10 fl oz coffee + 3.5 tsp sugar) comes to 59.9 → **60 cal**. Cortadito comes to 70.2 → **70 cal**.

**Caveat found while testing:** FDC "brewed coffee" caffeine (40 mg/100 g) gives the cortadito only ~18 mg, far below a real double espresso. Caffeine for espresso and cold-brew concentrate should come from the **roaster's figures**, and stays "estimated" until confirmed.

**Rules:** the USDA key lives only in a Netlify Function (`USDA_FDC_API_KEY`). Results come back as a **proposal** (a diff on `data/menu.json` with `nutritionSource.status: "estimated"` and the `fdcIds`), never a direct write. Cache FDC lookups by `fdcId` in Netlify Blobs to stay far below 1,000/hour.

## What the FDA requires (and what it means for one shop)

Sources: FDA Menu Labeling Requirements, https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements · 21 CFR 101.11, https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11 · FDA Food Allergies, https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies (checked 2026-12-09)

### Calorie labelling

- **Who must comply:** restaurants and similar retail food establishments that are **part of a chain with 20 or more locations**, doing business under the same name and offering substantially the same menu items. Compliance date: May 7, 2018.
- **A single shop is not covered.** 21 CFR 101.11 says a non-chain restaurant *may voluntarily register* to be covered (FDA Form 3757). **Recommendation: don't register** (that would make the rules binding), but **follow the format voluntarily** so the menu is consistent, honest and ready if the shop grows to a chain. Planning guidance only. Confirm with a food-law professional.
- **Format we copy from 101.11:**
  - Calories for each standard item, next to the name or price, in type **no smaller than the name or price**. "Calories" or "Cal" after the number.
  - **Rounding:** nearest 5 cal up to 50, nearest 10 above 50.
  - **Variable items (sizes, flavours):** two options → "**150/210 Cal**" with a slash. More than two → a range "**60-120 Cal**".
  - Beverages: calories for the full cup served without ice, unless the shop routinely uses a standard ice fill.
  - Two statements on the menu: "**2,000 calories a day is used for general nutrition advice, but calorie needs vary.**" and "**Additional nutrition information available upon request.**" The FDA's written-information set is calories, total fat, saturated fat, trans fat, cholesterol, sodium, total carbohydrates, sugars, fiber and protein, which our `nutrition` object holds.
  - 101.11's definition of "menu" **includes menus on the Internet**. Not binding for a single shop, but another reason to apply the same format in the app.
- **Estimated values:** show calories with an "est." marker and a short explanation ("estimated from USDA data, being confirmed") until staff confirm.

### Allergens and disclaimers

- **The nine major food allergens:** milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans and **sesame**. Sesame was added by the FASTER Act (signed April 23, 2021, effective **January 1, 2023**).
- **FALCPA labelling does not cover most unpackaged restaurant food**, or food put in a wrapper after the customer orders. It does apply when the shop packages and labels products itself, such as grab-and-go pastries in labelled boxes, which need a "Contains: wheat, milk, eggs" statement.
- **Cross-contact** means an allergen getting into a food unintentionally. FDA describes **"may contain" statements as voluntary**, for unavoidable cross-contact only, never a substitute for good practices, and they must be truthful.
- **How we show it responsibly:**
  - Allergens are listed **in words** on every item card ("Contains: milk, wheat, eggs"), never only as icons or colours.
  - "May contain" is a separate, truthful line, driven by `mayContain` (shared steam wands, the pastry case).
  - A menu-wide note, short and plain. Example, to be matched to what the kitchen really handles: "We handle milk, eggs, wheat, soy, tree nuts, peanuts and sesame in our kitchen. We can't guarantee any item is free of allergens. Please tell us about allergies before you order." (EN + ES)
  - Diet filters say "made without dairy ingredients" style wording, and the help text points customers with severe allergies to staff.
  - Modifier allergens shown on the option (almond milk → tree nuts).

## Prices and sales tax

Sources: Florida Statutes §212.07, http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0200-0299/0212/Sections/0212.07.html · FL DOR, Sales and Use Tax on Restaurants and Catering (GT-800035), https://floridarevenue.com/forms_library/current/gt800035.pdf · FL DOR Discretionary Sales Surtax 2026 (DR-15DSS), https://floridarevenue.com/Forms_library/current/dr15dss_26.pdf (checked 2026-12-09)

- **Rate:** restaurant sales, including food and drink "to go", are taxed at the **6% state rate plus any county discretionary surtax**. **Miami-Dade's surtax is 1%** (DR-15DSS 2026), so **7% combined** in most of Miami-Dade.
- **Watch the address.** Some Miami-Dade cities with a municipal resort tax also levy a local food-and-beverage tax (a 2025 Florida House bill analysis refers to them). If the shop is in Miami Beach or a similar resort-tax city, confirm with the city and an accountant.
- **Florida law (§212.07(2))** says dealers must **add** the tax to the sale price and **state it separately** on the receipt. **§212.07(4)** bars advertising that the dealer will absorb the tax, except under narrow conditions. The DOR rules found allow "tax included" pricing with posted notice for alcoholic beverages, but we found no equivalent for coffee-shop menus.
- **Decision: show prices without tax (`pricesIncludeTax: false`)** and add a short line: "Prices don't include sales tax (7% in Miami-Dade)." That's the norm, matches what the POS charges, and avoids a compliance question. Planning guidance, not tax advice. Confirm with the shop's accountant.
- Format prices with `Intl.NumberFormat(locale, { style: "currency", currency: "USD" })` in both languages. Prices in the JSON are numbers in **whole cents** (the schema enforces `multipleOf: 0.01`).

## Search and filters

- **Structured filters first:** category chips, diet chips (vegan, dairy-free…), "contains none of" allergen chips, calorie and caffeine sliders, hot/iced, "available now".
- **Plain-language search** ("dairy-free drinks under 200 calories") with a **small deterministic parser on the device**, no AI call. Map known words to filters (diet words, "under/below N cal", "decaf", "iced", category names in EN/ES), then free-text match name and description. It's free, works offline, and nothing leaves the phone.
- **Filtering uses the selected size and default options.** "Under 200 calories" passes if **any size** meets it and shows which ones ("12 oz: 60 Cal").
- Spanish works the same ("sin lácteos menos de 200 calorías"). A working parser and filter over the sample menu is in `samples/search-filter.mjs` (5 tests pass).
- **Milk must be optional where an item is dairy-free by default.** The sample uses a required `milk` group (min 1, default whole milk) for the cortadito and an optional `add-milk` group (min 0) for cold brew. Otherwise a "dairy-free" cold brew would carry milk in its default build.

## Sources

- USDA FoodData Central API guide: https://fdc.nal.usda.gov/api-guide
- FDC records used: https://fdc.nal.usda.gov/portal-data/external/171890 (brewed coffee) · https://fdc.nal.usda.gov/portal-data/external/171265 (whole milk) · https://fdc.nal.usda.gov/portal-data/external/169655 (granulated sugar)
- FDA Menu Labeling Requirements: https://www.fda.gov/food/food-labeling-nutrition/menu-labeling-requirements
- 21 CFR 101.11: https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-A/section-101.11
- FDA Food Allergies: https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies
- JSON Schema 2020-12 validation: https://json-schema.org/draft/2020-12/json-schema-validation · Ajv: https://ajv.js.org/json-schema.html
- W3C alt-text decision tree: https://www.w3.org/WAI/tutorials/images/decision-tree/
- Florida Statutes §212.07 and FL DOR GT-800035, DR-15DSS (links above)
- Florida House bill analysis HB 1221 (2025), local food and beverage tax mention: https://flsenate.gov/Session/Bill/2025/1221HB/Analyses/h1221b.IAS.PDF

### Schema extensions added 2026-12-12 (backward compatible, all optional)

- Top-level `ingredients[]` (`id`, `name` in en/es/ht, `optionIds[]`): a small registry of supplier-bought ingredients, so a supplier change can be traced to every item and option that uses it (Allergen Ripple, label reading). `item.ingredients[]` lists registry ids. Ids must be unique and every reference must exist (`menu-rules.mjs`).
- `modifierOption.mayContain[]` (major allergens an option may contain), next to the existing `allergens`, `sensitivities` and `mayContainSensitivities`.
- Fifteen more ids in the `sensitivity` enum (now 31): `oats`, `pea-protein`, `legumes`, `molluscs`, `mango`, `pineapple`, `citrus`, `kiwi`, `stone-fruits`, `apple`, `garlic`, `onion`, `food-dyes`, `aspartame`, `sugar-alcohols`. Their order in `AVOIDABLE` never changes (ticket codes use it); allergy ticket codes are 5 characters for the original ids and 8 when a newer id is used, and old codes still decode.
- The sample files in `docs/samples/` were already out of date before this change and were not touched.

