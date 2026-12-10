# Example 3: reviewing item names and descriptions for brand, truth and Spanish

The request: an agent drafted names and descriptions for the three items in `01-draft-additions.json` and a seasonal special. Here is how Lucía reviews them against `docs/brand-and-positioning.md` and `docs/miami-customers.md`. Allergen, calorie and tax wording goes to Hollyspitler (`food-labeling-compliance`) afterwards.

| # | Proposed text | Verdict | Why | Fix |
|---|---|---|---|---|
| 1 | "Miami's best café con leche!" | ✗ | Claim we can't back ("best"). Breaks the "true claims only" rule | "Cuban espresso with plenty of steamed whole milk" |
| 2 | "Real coffee, not that ventanita stuff." | ✗ | Talks down to ventanita culture and the traditionalists we want to win | Drop it. Let quality and price speak |
| 3 | "Our Cuban cold brew topped with guava cold foam" | ✓ | Local, specific, true. Guava is a Miami flavour as a first-class item | Keep |
| 4 | ES: "Café helado con espuma de guayaba. Tómelo frío." | ~ | Formal *usted* and generic "café helado" read like a translation. Miami speaks casually, and "cold brew" stays in English | "Nuestro cold brew cubano con espuma fría de guayaba" (native-speaker check) |
| 5 | "Guilt-free croqueta, only 120 calories!" | ✗ | Health-style claim; calories belong in the Cal field, not the copy | "Crispy, creamy ham croqueta from our local bakery" |
| 6 | Seasonal: "Art Basel special — limited time!" without dates | ~ | Fine idea (Miami Art Week, early December), but a special needs a real window | Add `availability.seasonal` `{ "start": "2026-12-01", "end": "2026-12-08" }` and tag `seasonal` |

## Checklist used

1. **True?** Only claims we can stand behind. No "best", no health claims, no "allergy-friendly" (Hollyspitler's rule too).
2. **On-brand?** "Specialty coffee with Miami soul": warm, quick, never snobby. One idea per description, ≤ 80 characters so it fits the card.
3. **Respectful?** No digs at ventanitas, hot coffee or any community.
4. **Natural Spanish?** Casual Miami register; local words kept (cortadito, pastelito, croqueta, cold brew). A native speaker confirms before publishing.
5. **Matches the data?** The description must not promise what the item's sizes, options or allergens contradict (e.g. "with oat milk" on an item whose default is whole milk).
6. **Price in range?** Run `02-price-check.mjs`: the $1.75 croqueta is below the Experts21 pastry range, so ask the owner before approving.

```
### Handoff
- To: orchestrator → menu-data-nutrition (update the add_item operations with the fixed copy) and food-labeling-compliance (review allergens)
- Why: fixes 1, 2, 4, 5, 6; croqueta price needs the owner
- Inputs: fixed EN/ES text in this table; 02-price-check.mjs output
- Blocking: no
```
