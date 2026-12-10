# Other ingredients and sensitivities (the second allergy group)

Checked 2026-12-10 with web-search summaries only. The session could not fetch the FDA, FSAI or NWS (weather.gov) pages directly (hosts not on the allowed list), so every row below says what the summary confirmed and what is from general knowledge and must be rechecked on the official page before the owner relies on it. This is planning guidance, not legal advice: confirm with the kitchen, the FDA, or a Florida food-law professional.

Sources:
- FDA, Food Allergen Labeling Guidance FAQs (5th edition Q&A, January 2025; coconut removed from the tree nut list): https://www.fda.gov/food/food-allergensgluten-free-guidance-documents-regulatory-information/frequently-asked-questions-food-allergen-labeling-guidance-industry
- FARE on the same update: https://www.foodallergy.org/fare-blog/update-fda-guidance-food-allergen-labeling
- Academy of Nutrition and Dietetics, "Coconut is no longer a tree nut allergen": https://www.eatright.org/health/health-conditions/allergies-and-intolerances/coconut-is-no-longer-a-tree-nut-allergen
- EU Regulation 1169/2011, Annex II (14 allergens): https://www.legislation.gov.uk/eur/2011/1169/annex/II (retained UK copy) and FSAI's plain list https://www.fsai.ie/enforcement-and-legislation/legislation/food-legislation/food-information-fic-(labelling)/list-of-14-allergens
- FDA sulfites: 21 CFR 101.100(a)(4), 10 ppm or more must be declared: https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-G/section-101.100

## What the checks found

| Topic | Confirmed by the search summaries | Not confirmed (recheck) |
|---|---|---|
| **Coconut** | FDA's 5th-edition Q&A guidance (final, 2025-01-06) no longer lists coconut in the Tree Nut List. Coconut-allergic people still need to avoid it; the change is about FALCPA labeling, not about whether coconut can cause allergic reactions | The exact wording of the remaining tree nut list (two summaries disagree on which nuts stayed). The app keeps `tree-nuts` as is and gives coconut its own entry |
| **EU 14 allergens** | Annex II has 14 entries; celery, mustard and lupin are on it; "cereals containing gluten" is an exhaustive list in the Annex | Full list in one place; the cereal names (wheat, rye, barley, oats and hybrids) and the sulphite threshold of more than 10 mg/kg or 10 mg/l are from general knowledge |
| **Sulfites (US)** | Sulfites at 10 ppm or more must be declared (21 CFR 101.100(a)(4), 130.9); a January 2022 rule moved the method to AOAC 990.28 | How a restaurant should disclose sulfites for unpackaged food is not covered here; ask the kitchen which syrups, dried fruit or wine are used |
| **Gluten and oats** | Not covered by the searches | FDA's "gluten-free" rule (under 20 ppm, from wheat, rye, barley and crossbreeds) and oat cross-contact are from general knowledge. Reason for the app's choices: a shared kitchen with wheat can't support a "gluten-free" claim, so the muffin lost its tag and oat milk is shown as "may contain gluten" |
| **Caffeine, cocoa, cinnamon, alcohol, gelatin, honey, banana, avocado, strawberry, corn** | Not regulated allergens in the US or EU lists; they are intolerances, medical or personal avoidance (and, for gelatin, honey and alcohol, religious or dietary) | Nothing to confirm on a law; the owner confirms each with the kitchen |

## What the app does with it (data/menu.schema.json)

- The nine FDA major allergens stay exactly as they were, first. The second group is "Other ingredients and sensitivities": `gluten`, `coconut`, `corn`, `sulfites`, `mustard`, `celery`, `lupin`, `cocoa`, `cinnamon`, `caffeine`, `alcohol`, `gelatin`, `honey`, `banana`, `avocado`, `strawberry`.
- `wheat` stays a major allergen. `gluten` means gluten from wheat, barley, rye or oats. Every wheat item also lists `gluten`, so a customer who avoids gluten does not see wheat items (a validator warning catches a miss).
- Fields: `sensitivities` and `mayContainSensitivities` on items, and `sensitivities`, `mayContainSensitivities` and `removesSensitivities` on options. All optional, so older menus stay valid.
- The tags are drafted from the recipe descriptions and typical ingredients (for example "may contain corn" for flavored syrups, "may contain gluten" for oat milk). They are **never marked owner-reviewed**: the existing line "Allergens not yet reviewed by the owner. Ask staff." shows on every item until the owner sets `allergensReviewed` (it covers both groups).
- Wording rules: facts only, in words. "May contain" and "ask staff" where unsure. Never "safe", "allergen-free" or "X-free" about food (`FORBIDDEN_CLAIMS` now also covers coconut, corn, sulfite, mustard, celery, lupin, cocoa, chocolate, cinnamon, alcohol, gelatin, honey, banana, avocado and strawberry in English, Spanish and Kreyòl). "No caffeine" stays a filter label based on `caffeineMg = 0`, not an allergy promise.
- Kreyòl words for the second group are drafts for a native speaker.

## Weather API note (for the Home widget, D13)

The search summary of the NWS API page says a User-Agent that identifies the application, ideally with contact information, is required, and that browsers may be unable to set it (so the call is made from a Netlify Function). The `/points/{lat},{lon}` then `forecastHourly` route is from the API's general structure, not from a fetched spec page: check https://api.weather.gov/openapi.json before relying on field names. Terms and rate guidance: https://www.weather.gov/documentation/services-web-api
