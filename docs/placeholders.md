# Placeholders the owner must fill

Everything below is shown on the site as an honest placeholder ("coming soon", "Photo placeholder") until you provide it. Nothing here was invented. Shop details go in `data/site.json` (edited in Claude Code with review); menu facts go through the Agent Console.

## Shop details (`data/site.json`)

| Placeholder | Field | Where it shows |
|---|---|---|
| **ORDER LINK** | `orderUrl` (https://…) | Home "Order ahead" button (shows "coming soon" until set) |
| **ADDRESS** (school-project stand-in: FAU, 777 Glades Road, Boca Raton, FL 33431) | `address` `{ street, city, region, postalCode }` | Visit us, Home "Directions" (Google Maps link is built from it), footer on every page, printable allergy card and table tent, schema.org |
| **PHONE** (school-project stand-in: FAU main line, (561) 297-3000) | `phone` | Visit us, schema.org |
| **HOURS** (set 2026-12-10, confirmed) | `hours` per day, `hoursConfirmed: true` | Open-now label, Visit us table, footer, concierge, schema.org. Mon–Fri 7:00 a.m.–9:00 p.m., Sat–Sun 6:00 a.m.–midnight (`"24:00"`; the owner said "12 p.m." and meant the midnight close). Closed Thanksgiving, Christmas Eve, Christmas Day, Easter Sunday |
| **OUR STORY: co-founders should personalize it** | `story` `{ en, es, ht }` (paragraphs separated by a blank line) and `cofounders` `[{ name }]` in `data/site.json` | Our story page, Home teaser, schema.org `founder`. Written for Abdur, Naomi and Holly from true-to-them feelings only (no invented events). **Add your own real moments** (why allergies matter to you, a first cafecito, a name) and have a native speaker review the Kreyòl. The "story coming soon" placeholder and the old `ownerStory` entry are gone |
| **CATERING EMAIL** | `cateringEmail` | "Colada for the office" form |
| **NEWSLETTER EMAIL** | `clubEmail` | Cafecito Club newsletter form (or choose a newsletter service: needs a decision) |
| **MENUGUARD SALES EMAIL** | `menuguard.salesEmail` | "Book a demo" form |
| **Loyalty mechanics** | copy in `public/js/site-strings.js` | Assumes a paper stamp card at the counter (10th coffee free). Confirm, or tell us how you track it |
| **Plan features** | `owners.plans` copy | Café / Café Pro / Group descriptions are a draft ("Plan details are a draft") |

## Menu (Agent Console, owner approval)

| Placeholder | What to do |
|---|---|
| **Allergens reviewed [date]** | All 80 items show "Allergens not yet reviewed by the owner. Ask staff." After checking each item with the kitchen, approve an `update_item` that sets `allergensReviewed: { "date": "YYYY-MM-DD", "by": "owner" }` |
| **Real items, prices, nutrition** | The 80-item menu is illustrative. Every price (Miami-style placeholders, e.g. a cortadito $3.75, a Cuban sandwich $10.95), calorie figure and allergen line is a placeholder you must confirm. 79 of 80 items have estimated nutrition |
| **Haitian Creole menu text** | Every item, category, option and special now has a Kreyòl draft (`menu.htDraft: true`) written by the team, NOT by a native speaker. Have a native speaker review it, then set `htDraft` to false |

## Photos to provide (your own, or licensed; never another café's)

**Every picture on the site is now an original illustration** drawn for this project (Hot Miami style, `scripts/make-illustrations.mjs`): no stock photos, no other café's art. Each is labelled "Illustration – real photo coming" (visible caption, `alt` text in three languages, SVG `<title>`). Replace each with a real photo (JPEG or WebP, 1600 px wide for the hero, 1200 px for the others, under 2 MB), then update the item's `photo` (drop `illustration: true`, change the `.svg` path to the photo) through the console, or the file for site scenes.

Site scenes (`public/images/placeholders/`):

1. **Hero**: your bar or a cortadito in morning light (4:5 on phones) → `hero.svg`
2. **Storefront**: the shop from the street, sign visible → `storefront.svg` (Visit us)
3. **Our story**: the three co-founders at the counter → `story.svg`
4. **Catering**: a colada with little cups on an office table → `catering.svg`
5. **Cafecito Club**: a stamp card or a regular's cafecito → `club.svg`
6. **Today's special** fallback → `item.svg` (the special shows its own item picture first)
7. **Sample menu photo** for the photo-import demo → `public/demo/sample-menu-photo.svg` (not a real shop; keep it for the demo)

Menu items (`public/images/menu/<item-id>.svg`, 80 files): one square-ish photo per item, uploaded through the console's photo upload as `public/images/menu/<item-id>.jpg`. Items: cortadito, cafecito, cafe-con-leche, lavender-latte, cold-brew, guava-pastelito, frozen-caramel-coffee, frozen-mocha, frozen-vanilla-creme, cheese-pastelito, beef-pastelito, butter-croissant, chocolate-croissant, vegan-banana-bread, almond-orange-muffin, cuban-toast, egg-cheese-cuban, avocado-toast, spanish-tortilla, yogurt-parfait, overnight-oats, tropical-fruit-cup, ham-croqueta, green-tea, black-tea, mango-tea, bubbly-refresher, hash-browns, breakfast-burrito, grilled-cheese, empanada, cappuccino, latte, americano, iced-latte, iced-cafe-con-leche, iced-mocha, iced-caramel-latte, miami-iced-latte, vietnamese-iced-coffee, iced-colada, sweet-cream-cold-brew, coconut-cream-cold-brew, guava-cold-brew-tonic, matcha-latte, chai-latte, hibiscus-iced-tea, chamomile-tea, guava-lemonade, passion-fruit-lemonade, mango-refresher, mamey-batido, mango-smoothie, strawberry-banana-smoothie, papaya-batido, fresh-orange-juice, carrot-orange-juice, hot-chocolate, cuban-chocolate, kids-hot-chocolate, kids-chocolate-milk, kids-steamer, kids-apple-juice, guava-only-pastelito, coconut-pastelito, ham-cheese-croissant, blueberry-muffin, chocolate-chip-cookie, oatmeal-raisin-cookie, guava-cream-cheese-cookie, galletas-cubanas, glazed-donut, guava-filled-donut, dulce-de-leche-donut, chocolate-donut, flan, tres-leches-cup, cuban-sandwich, medianoche, bikini-sandwich.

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


## Added for the integrations and class demo (2026-12-10)

| Placeholder | What to do |
|---|---|
| **Presenter code** | Set `POLL_PRESENTER_CODE` in Netlify before class; it is never in the repo. Local server uses `class-demo` |
| **Square sandbox token** | Create a Square developer account, copy the sandbox access token into `SQUARE_ACCESS_TOKEN`. The API paths and version are UNVERIFIED (ADR 0014): check them against Square's docs from a machine that can reach developer.squareup.com before relying on the sync |
| **Insights decision** | `INSIGHTS_ENABLED` stays unset until the owner decides (ADR 0016). While off, nothing is counted |
| **Photo/vision** | Reading a menu or label photo with Claude vision is optional and behind ADR 0015; the demo uses scripted rows from an original illustration |
| **Owner tools language** | The owner tools (`#tools`, console Owner tools) are in English; the customer pages (ticket, staff training, health score, tents, hub, presenter) are English, Spanish and Kreyòl (draft) |
| **Staff quiz** | The 5 questions and the checklist are practice material, not a certificate. Have the owner and a trainer adapt them |
| **Table tents** | Print `#tent` after the production URL is final (the QR codes use the address you open the page from) |

## New in the bigger menu and the lab features (2026-12-12)

| What | Owner action |
|---|---|
| 33 new items, 8 option groups, 6 more milks | Confirm every price, calorie figure and allergen. All are drafts, "not yet reviewed by the owner" |
| New avoidable tags (oats, pea protein, legumes, molluscs, mango, pineapple, citrus, kiwi, stone fruits, apple, garlic, onion, food dyes, aspartame, sugar alcohols) | Confirm against real recipes and supplier labels |
| Guesses to check first | caramel syrup (may contain milk), hazelnut syrup (tree nuts), sugar-free vanilla syrup (sweetener unknown), grape refresher (food dyes), acai granola (almond, oats), soup of the day (legumes, onion, garlic, celery), garden salad dressing (mustard, sulfites), quiche (onion, garlic), oat milk (may contain wheat), no-wheat bread and wrap (may contain wheat) |
| `POLL_PRESENTER_CODE` (Netlify env var) | Needed for Mystery Cup and the vote round |
| `ANTHROPIC_API_KEY` (Netlify env var) | Only for real supplier-label reading |
| Order ahead or delivery | Undecided: the app says "order online" and "your order" until you choose |

