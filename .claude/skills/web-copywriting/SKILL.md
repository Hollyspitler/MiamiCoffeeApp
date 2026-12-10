---
name: web-copywriting
description: "Web copywriting for the customer site. Use when writing or editing page copy (Home hero, promise, Visit, Our story, Catering, Cafecito Club, footer, MenuGuard AI page) in English, Spanish and Haitian Creole: short, true to the shop, no invented facts, testimonials, customers or results, no safety claims."
---

# Web copywriting

- Voice: "specialty coffee with Miami soul": warm, short, concrete (`brand-messaging`).
- Strings live in `public/js/site-strings.js` (`en`, `es`, `ht`). Every key exists in all three (unit test). Haitian Creole is reviewed by a native speaker before launch.
- **Never invent**: owner story, address, hours, awards, customers, testimonials, results, sourcing claims. Use a visible placeholder and list it in `docs/placeholders.md`.
- **Never claim safety**: no "safe", "allergen-free", "allergy-friendly" promises; the test `customer copy never claims safety` enforces it. "Allergy Safe Mode" is the owner's feature name (open finding D12-F1).
- Stats need a source link and a date; if unverified, don't publish (FTC: claims need substantiation).
- Microcopy: buttons are verbs, ≤ 4 words; one idea per sentence; readable while walking (Wren).
