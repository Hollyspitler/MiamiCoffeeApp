# Concierge guardrails and allergen claims

Sources:
- FDA, Food Allergies: https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**
- OWASP Top 10 for LLM Applications (prompt injection, overreliance): https://genai.owasp.org/llm-top-10/ — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**
- CDC EHS-Net, Food Allergy Knowledge and Attitudes of Restaurant Managers and Staff: https://stacks.cdc.gov/view/cdc/44343 — quoted via a search summary on 2026-12-10: "in 45% of these cases, the food allergic customers had alerted the restaurant to their allergy in advance", citing Furlong et al. 2001.

## What we take from them
- Telling staff does not prevent every reaction (the 45% figure), so the concierge **adds** a staff conversation, never replaces it.
- The nine major U.S. allergens include sesame (project docs, doc 01). Words come from `STRINGS.<lang>.allergens`.
- A retrieval-only design removes most LLM risks (no generated text, nothing to inject into). Keep it that way unless a decision memo says otherwise.
