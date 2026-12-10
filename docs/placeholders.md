# Placeholders the owner must fill

Everything below is shown on the site as an honest placeholder ("coming soon", "Photo placeholder") until you provide it. Nothing here was invented. Shop details go in `data/site.json` (edited in Claude Code with review); menu facts go through the Agent Console.

## Shop details (`data/site.json`)

| Placeholder | Field | Where it shows |
|---|---|---|
| **ORDER LINK** | `orderUrl` (https://…) | Home "Order ahead" button (shows "coming soon" until set) |
| **ADDRESS** (school-project stand-in: FAU, 777 Glades Road, Boca Raton, FL 33431) | `address` `{ street, city, region, postalCode }` | Visit us, Home "Directions" (Google Maps link is built from it), schema.org |
| **PHONE** (school-project stand-in: FAU main line, (561) 297-3000) | `phone` | Visit us, schema.org |
| **HOURS** | `hours` per day, then `hoursConfirmed: true` | Open-now label, Visit us table, concierge, schema.org. Today: 6:00 a.m.–3:00 p.m. every day, marked "Hours to be confirmed" |
| **OWNER STORY** | `ownerStory` `{ en, es, ht }` (paragraphs separated by a blank line) | Our story page, Home teaser |
| **CATERING EMAIL** | `cateringEmail` | "Colada for the office" form |
| **NEWSLETTER EMAIL** | `clubEmail` | Cafecito Club newsletter form (or choose a newsletter service: needs a decision) |
| **MENUGUARD SALES EMAIL** | `menuguard.salesEmail` | "Book a demo" form |
| **Loyalty mechanics** | copy in `public/js/site-strings.js` | Assumes a paper stamp card at the counter (10th coffee free). Confirm, or tell us how you track it |
| **Plan features** | `owners.plans` copy | Café / Café Pro / Group descriptions are a draft ("Plan details are a draft") |

## Menu (Agent Console, owner approval)

| Placeholder | What to do |
|---|---|
| **Allergens reviewed [date]** | All 31 items show "Allergens not yet reviewed by the owner. Ask staff." After checking each item with the kitchen, approve an `update_item` that sets `allergensReviewed: { "date": "YYYY-MM-DD", "by": "owner" }` |
| **Real items, prices, nutrition** | The starter menu is illustrative (unchanged from before). 30 of 31 items have estimated nutrition |
| **Haitian Creole menu text** | Item names and descriptions show in English in Kreyòl. Add `ht` names via the console after a native speaker reviews |

## Photos to provide (your own, or licensed; never another café's)

Placeholders are original drawings in `public/images/placeholders/`. Replace each with a real photo (JPEG or WebP, at least 1600 px wide for the hero, 1200 px for the others, under 2 MB):

1. **Hero**: your bar or a cortadito in morning light (portrait-friendly crop, 4:5 on phones) → `hero.svg`
2. **Storefront**: the shop from the street, sign visible → `storefront.svg` (Visit us)
3. **Our story**: the owner or team at the counter → `story.svg`
4. **Catering**: a colada with little cups on an office table → `catering.svg`
5. **Cafecito Club**: a stamp card or a regular's cafecito → `club.svg`
6. **Today's special**: one photo per featured item (cortadito, cafecito, café con leche, cold brew, guava pastelito… any item with the "featured" tag) → `item.svg` today
7. **Menu items (optional, all 31)**: square-ish photos uploaded through the console's photo upload (`public/images/menu/<item-id>.jpg`)
8. **App icon / logo**: if you have a logo, the icons in `public/icons/` (now a generated "M" mark) and the brand mark in the header
9. **Social share image** (1200×630) for links shared on WhatsApp/Instagram (`og:image`, not set yet)

## MenuGuard AI page facts

| Figure | Status |
|---|---|
| "More than 33 million people in the U.S. have food allergies" (FARE) | Published with link to https://www.foodallergy.org/resources/facts-and-statistics. Seen in FARE's own pages via search on 2026-12-10; the page itself could not be opened from the build session. Recheck before launch |
| "45% … had told the restaurant about their allergy in advance" | Published, attributed to the original study (Furlong et al., J Allergy Clin Immunol 2001, https://pubmed.ncbi.nlm.nih.gov/11692117/) as cited by the CDC EHS-Net study (https://stacks.cdc.gov/view/cdc/44343). Data are from 2001; the wording is the study's, not "even after warning staff" |
| "$25–$100 per item, per an FDA estimate" | **Not published.** Search found this range only in a CSPI fact sheet attributing it to FDA; the FDA final-rule documents found give different per-item estimates. The calculator uses your own quotes (prefilled $25 and $100 as editable examples, labelled as such). Send us the FDA page if you have it |
| Customers, testimonials, results | None shown, by design |

## Added for the pitch (2026-12-10, branch `claude/relaxed-archimedes-whd17q`)

| Placeholder | What to do |
|---|---|
| **Other ingredients and sensitivities: owner review** | Every item and option has second-group tags (gluten, coconut, corn, sulfites, mustard, celery, lupin, cocoa, cinnamon, caffeine, alcohol, gelatin, honey, banana, avocado, strawberry) guessed from the recipes by Rafa and checked by Hollyspitler's rules. They are NOT owner-reviewed: customers see "Allergens not yet reviewed by the owner. Ask staff." Check each with the kitchen (especially corn in syrups, gluten in oat milk, honey and strawberry in the parfait), then approve `update_item` with `allergensReviewed` (it covers both groups) |
| **Tags corrected, owner to confirm** | The almond-orange muffin lost its "(gluten-free)" name and tag (it may contain wheat). Cortadito, café con leche, cold brew, frozen mocha and frozen vanilla crème lost "nut-free" (they offer almond milk). Overnight oats lost "gluten-free" (oat milk) and its "Gluten-free oats" wording. Still tagged dairy-free: the muffin (may contain milk). Still tagged gluten-free with an oat-milk option that may contain gluten: cortadito, café con leche, cold brew and the frozen drinks (the option says so) |
| **Weather picks (D13, proposed)** | `weatherPicks` in `data/menu.json` are placeholder picks (hot: frozen caramel coffee, warm: cold brew, mild: cortadito, cool: café con leche, rain: Cuban toast). Choose your own |
| **NWS contact** | Set `NWS_USER_AGENT` in Netlify (docs/setup.md) to an address you read. Until then a generic User-Agent is sent |
| **Kreyòl** | The second-group words, the picker note, the allergy-card sentences and the Live demo strings are drafts for a native speaker. The Live demo page shows English in Kreyòl |

