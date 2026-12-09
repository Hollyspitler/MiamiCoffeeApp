# Example 3: a full orchestrated request, start to finish

**Owner:** "Add a guava cold foam latte at $7.25 and let it show up as an iced pick on hot days."

## 1. Plan (pattern: orchestrator-workers + sectioning)

Sub-tasks and waves from `01-plan-waves.mjs`:

| Wave | Parallel briefs |
|---|---|
| 1 | `coffee-business-advisor` (item name, EN/ES, price check, tags) · `ux-designer-apple-hig` (pick reason lines) |
| 2 | `open-meteo-integration` (confirm `featured` + `iced` makes it eligible, add test row) · `frontend-engineer` (render, bilingual) |
| 3 | `security-engineer` (review) · `qa-engineer` (tests + axe) |

## 2. Brief (wave 1, both in the same turn)

```
Role: lead
Owner's request (verbatim): "Add a guava cold foam latte at $7.25 and let it show up as an iced pick on hot days."
Your task: write the menu.json entry (id, EN/ES name and description, price, tags incl. iced+featured, dietary).
Inputs: knowledge/coffee-business-advisor/docs/menu-and-pricing-direction.md; menu is still draft.
Constraints: static site + Functions only; D1–D3; price within Experts21 signature-cold range.
Return: the JSON entry, a price-range check, open questions, and a Handoff block. ≤ 300 words.
```

## 3. Handoffs come back

- Advisor: entry ready. $7.25 sits in the $6.75–$8.00 range. Handoff → orchestrator, not blocking.
- Wren: two reason lines (EN/ES), one needs a native-speaker check. Handoff → `frontend-engineer`.
- Routed by `02-handoff-router.mjs` → wave 2 briefs carry these inputs.

## 4. Reconcile

Builder wanted "Guava Foam" as the short label, Wren wanted the full name. Sent each the other's reason once. Agreed: full name in the menu, short label only in the pick card. Decision recorded in the answer.

## 5. Final answer to the owner

**Answer:** The guava cold foam latte ($7.25) is in the menu and can be the iced pick on hot days. It's ready for you to approve.

- **What changed:** `public/menu.json` (+1 item), `docs/01…` table note. One commit after you approve.
- **Who did what:** advisor (item, price), Wren (copy), Open-Meteo expert (rule test), front-end (render), security (pass), QA (pass, axe clean).
- **Open:** Spanish line "espuma fría de guayaba" needs a native-speaker check.
- **Next step:** review the diff and click Approve. Netlify deploys right after.
