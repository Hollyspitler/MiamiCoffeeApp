---
name: bilingual-localization
description: "Write and check English and Spanish text for the Miami Coffee Shop Menu so it sounds natural to Miami: item names and descriptions, photo alt text, allergen and diet wording, FDA statements, the tax line, filters and install hints, with lang attributes set correctly and room for both languages in the layout. Use for any customer-facing text. Carried over from Experts21."
---

# Bilingual localization (EN / ES)

Carried over from Experts21.

## Steps

1. Write from the meaning, not word for word. Keep Miami terms as locals say them: *cafecito, colada, cortadito, café con leche, pastelito, croqueta, pan con mantequilla, espumita*.
2. Choose neutral Miami Spanish where Cuban, Venezuelan and Colombian words differ, and note the choice.
3. Allergen words are exact, not creative: leche, huevo, pescado, mariscos crustáceos, frutos secos de árbol, maní, trigo, soya, ajonjolí.
4. Check fit: chips and tab labels fit in both languages on a 320 px screen (Spanish runs ~20–30% longer).
5. In the data, every string is `{ "en": "...", "es": "..." }` (the schema requires both). In the page, `<html lang>` follows the switch and mixed text gets its own `lang`.
6. Haitian Creole or Portuguese only when the owner asks.

## Output

Side-by-side table (key · EN · ES · notes), plus anything a native speaker should confirm.

## Rules

- A native Miami Spanish speaker reviews final public text, and **always** the allergen notice and FDA statements.
- Don't machine-translate menu text without review.
