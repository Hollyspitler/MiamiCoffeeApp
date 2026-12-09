# Example 3: reviewing drink-pick copy for brand, truth and Spanish

The request: an agent proposed new drink-pick lines. Here is how the advisor reviews them against `docs/brand-and-positioning.md` and `docs/miami-customers.md`.

| # | Proposed line | Verdict | Why | Fix |
|---|---|---|---|---|
| 1 | "Miami's best cold brew is waiting for you!" | ✗ | Claim we can't back ("best"). Breaks the "true claims only" rule | "It feels like 91° — Cuban cold brew it is." |
| 2 | "Too hot for real coffee? Try our iced latte." | ✗ | Talks down to hot-coffee drinkers and ventanita culture ("real coffee") | "Hot one today. Keep it iced?" |
| 3 | "Stormy out — a warm cortadito, por favor." | ✓ | Local, warm, true (it's a storm-rule pick), natural code-switch | Keep |
| 4 | ES: "Hace calor: tome un café helado." | ~ | Formal *usted* + generic "café helado" sounds like a translation. Miami speaks casually | "¡Qué calor! Cold brew cubano, bien frío." (native-speaker check) |
| 5 | "Hurricane special: 50% off!" | ✗ | Pricing promise and storm-related promo. Needs the owner's decision, and it reads badly during emergencies | Don't run promotions on storm days. Use the closure banner from `hours.json` |

## Checklist used

1. **True?** Only claims we can stand behind. No "best", no health claims.
2. **On-brand?** One pillar per line (here Miami identity or speed). Warm, quick, never snobby.
3. **Respectful?** No digs at ventanitas, hot coffee or any community.
4. **Natural Spanish?** Casual Miami register, local words kept. A native speaker confirms before publishing.
5. **Matches the rule that triggered it?** The reason must match the weather rule (e.g. "stormy" only for codes 95–99).

Handoff from this review: to `ux-designer-apple-hig` for the final copy table, and to `open-meteo-integration` if a line needs a new rule.
