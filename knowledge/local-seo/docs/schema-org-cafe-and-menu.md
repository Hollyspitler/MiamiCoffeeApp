# schema.org for a café and its menu

Sources:
- https://schema.org/CafeOrCoffeeShop — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.** (a FoodEstablishment subtype with `hasMenu`, `servesCuisine`, `openingHoursSpecification`).
- https://schema.org/Menu, https://schema.org/MenuSection, https://schema.org/MenuItem — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**
- Google Search Central, Local business structured data: https://developers.google.com/search/docs/appearance/structured-data/local-business — Not re-fetched on 2026-12-10 (the session's network blocked the site). Treat as a pointer and **recheck before relying on it.**

## Our choices
- Built at deploy by `buildJsonLd()` (scripts/build.mjs). Address, phone and hours only once confirmed in `data/site.json`.
- Nutrition only for items with confirmed nutrition; no diet claims.
