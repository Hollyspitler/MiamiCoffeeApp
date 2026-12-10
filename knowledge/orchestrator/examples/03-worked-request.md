# Example 3: a full orchestrated request, start to finish

**Staff (Agent Console, signed in with Supabase as a `super_admin`):** "Add an oat milk lavender latte at $5.75, 210 calories."

## 1. Plan (pattern: orchestrator-workers + sectioning)

Waves from `01-plan-waves.mjs`:

| Wave | Briefs |
|---|---|
| 1 (parallel) | `coffee-business-advisor` (Lucía: price check, EN/ES name and description) · `menu-data-nutrition` (Rafa: `add_item` operation, 16 oz size, estimate, schema check) |
| 2 | `food-labeling-compliance` (Hollyspitler: allergens, diet tags, options, Cal format, tax line) |
| 3 | `menu-data-nutrition` (apply fixes, re-validate) |
| 4 | `qa-engineer` (Omar: schema and display tests on the proposed menu) |

## 2. Brief (wave 1, both in the same turn)

```
Role: lead
Request (verbatim): "Add an oat milk lavender latte at $5.75, 210 calories."
Your task: write one add_item operation for data/menu.json: id, EN/ES name and description, sizes
(12 oz $5.75 / 210 Cal; propose a 16 oz), allergens, dietary, modifierGroupIds, nutritionSource.
Inputs: knowledge/menu-data-nutrition/**; docs/samples/menu.schema.json.
Constraints: D1–D11; operations only (D5); calories FDA-rounded; mark estimates "estimated".
Return: the operation, validator output, open questions, and a Handoff block. ≤ 300 words.
```

## 3. Handoffs come back

- Lucía: $5.75 fits the Experts21 specialty-latte range; suggests 16 oz at $6.50. Handoff → orchestrator, not blocking.
- Rafa: operation VALID; 16 oz estimated at 270 Cal from the 12 oz recipe scaled (oat milk spec + syrup); `status: "estimated"`, `method: "recipe-calculation"`. Handoff → `food-labeling-compliance`.
- Hollyspitler: PASS WITH FIXES. Drop "nut-free" (almond milk shares the steam wands); show "Guava cold foam: adds milk" on the option. Blocking.
- Routed by `02-handoff-router.mjs` → wave 3 brief to Rafa carries Hollyspitler's findings.

## 4. Reconcile

Lucía wanted the description to say "dairy-free and allergy-friendly"; Hollyspitler blocked "allergy-friendly". Shared each reason once. Agreed: the `dairy-free` tag stays, the marketing words go, allergens live in the allergen line.

## 5. Final answer

**Answer:** The oat milk lavender latte (12 oz $5.75 / 210 Cal, 16 oz $6.50 / 270 Cal, both "est.") is ready as a proposal. Only the owner can approve it.

- **What changed:** one `add_item` operation on `data/menu.json`, `menuVersion` 2026-12-09.1 → .2. One commit after the owner approves.
- **Who did what:** Lucía (price, words), Rafa (operation, estimate, validation), Hollyspitler (labeling: pass with fixes, fixed), Omar (tests: PASS).
- **Open:** caffeine is a sample figure; confirm with the roaster. Staff confirm nutrition to clear "est.".
- **Next step:** the `super_admin` reviews the diff, enters the authenticator code (`aal2`, D11 proposed) and clicks Approve. Netlify validates again and deploys.
