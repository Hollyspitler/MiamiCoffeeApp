# 0012. Brand site, Allergy Safe Mode, MenuGuard AI showcase and growth agents

Date: 2026-12-10 · Status: **proposed** (owner asked for it on 2026-12-10; confirmed when the owner merges branch `claude/relaxed-archimedes-whd17q` after the demo) · Deciders: owner

## Context

D4 limited scope to the digital menu app, and the weather feature was removed under D4. On 2026-12-10 the owner asked for a premium brand site (Home, Menu, Visit, Our story, Catering, Cafecito Club), English/Spanish/Haitian Creole, an Allergy Safe Mode with an allergy card and a customer concierge, a "For café owners: Powered by MenuGuard AI" business page, and six new agents, one of them using the Open-Meteo weather API.

## Decision (proposed)

Widen D4 to **"the café's website and menu app, plus the MenuGuard AI showcase page"**, keeping every other decision:

- **Still static + Functions.** No new server, database or paid service. Customers still never sign in (Cafecito Club is an in-store stamp card; no accounts).
- **Allergy Safe Mode** stores the customer's allergens **only in their browser** (localStorage). Nothing is sent.
- **Concierge** runs on the phone, rule-based, from `menu.json` only. No public AI endpoint, no cost. An LLM concierge would need its own decision memo (cost, abuse, hallucination).
- **Forms** (catering, newsletter, demo) open the customer's email app with a prefilled message to an address in `data/site.json`. No customer data is stored by the site. Netlify Forms was considered but its Free-plan limits could not be checked on 2026-12-10.
- **Weather** is allowed only for `specials-planner`, server-side or in Claude Code, producing owner-approved proposals. Never in the customer site. `scripts/validate_team.py` enforces this.
- **Shop details** live in `data/site.json`, edited in Claude Code with review (not by the console, D5 unchanged).

## Open items for the owner

1. **Open-Meteo is free only for non-commercial use** (search summary of https://open-meteo.com/en/terms, 2026-12-10). Buy a subscription or use the National Weather Service API.
2. **Feature name "Allergy Safe Mode"** (finding F1, food-labeling-compliance): "Safe" can read as a promise. Options: keep (it's a feature name; the UI never calls an item safe), or rename to "Allergy Mode" / "Allergy Filter". Owner decides.
3. **Haitian Creole** text is a draft; a native speaker must review it. Menu item names and descriptions show in English in Kreyòl until `menu.json` gets `ht` text.
4. **MenuGuard stats**: two figures are published with sources; the "$25–$100 per item, per an FDA estimate" figure could not be traced to an FDA document and is **not published** (see `docs/placeholders.md`).

## Consequences

More pages to keep true (placeholders listed in `docs/placeholders.md`). The service worker caches `site.json` and `team.json` too. The build writes `public/index.html` from `src/index.html` with schema.org JSON-LD.

## Links

docs/README.md (D4, D12), docs/placeholders.md, docs/expert-roster.md (growth agents)
