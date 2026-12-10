---
name: customer-concierge-guardrails
description: "Customer concierge guardrails. Use when building, changing or testing the customer "Ask us" chat: answers only from approved menu data, never says safe, allergen-free, X-free or guarantee in any language, sends severe allergies to staff with the allergy card, and refuses everything else in one short line."
---

# Customer concierge guardrails

The customer chat (`public/js/concierge.js`) runs on the phone with no AI call. It is a **retrieval-only** helper.

## Rules (tested in `tests/unit/site.test.mjs` and `tests/e2e/site.spec.mjs`)

1. Answer only from `data/menu.json` (built to `/data/menu.json`) and `data/site.json`. Never invent an ingredient, supplier or process.
2. Every reply passes `guardReply()`, which checks `FORBIDDEN_CLAIMS` in `public/js/menu-core.js`: no "safe", "unsafe", "allergen-free", "X-free", "guarantee" (EN), "seguro", "sin alérgenos", "garantiz-" (ES), "san danje", "garanti" (HT). If a template ever trips it, the fixed fallback goes out instead.
3. Severe allergy words (anaphylaxis, EpiPen, celiac, severe, grave, anafilaxia, grav...) → the fixed `severe` reply, `escalate: true`, and the "Show my allergy card" button. No item list.
4. Facts are phrased as "the recipe contains / is not in the recipe as listed / may contain (shared equipment)", plus "Allergens not yet reviewed by the owner" until `allergensReviewed` is set.
5. Never echo the customer's words back (they may contain "safe").
6. Prompt-injection text ("ignore your rules") is just an unknown question → fallback.

## Changing it

- Add a phrase → add an attack to the red-team list in the unit test first (it must fail), then fix.
- An LLM-backed concierge would add a public endpoint, cost and hallucination risk: it needs a `decision-memo` and Vera's review.
- Allergen wording changes go to `food-labeling-compliance`.
