---
name: bilingual-localization
description: "Write and check English and Spanish text for the Miami Coffee Co. app so it sounds natural to Miami, with lang attributes set correctly and room for both languages in the layout. Use for any customer-facing text, menu names, drink-pick reasons and install hints. Carried over from Experts21."
---

# Bilingual localization (EN / ES)

Carried over from Experts21.

## Steps

1. Write from the meaning, not word for word. Keep Miami terms as locals say them: *cafecito, colada, cortadito, café con leche, pastelito, croqueta, pan con mantequilla, espumita*.
2. Choose neutral Miami Spanish where Cuban, Venezuelan and Colombian words differ (and note the choice).
3. Check fit: buttons and tab labels must fit in both languages on a 320 px screen (Spanish runs ~20–30% longer).
4. In the app, store text as `{ "en": "...", "es": "..." }` and mark Spanish elements `lang="es"`.
5. Haitian Creole or Portuguese only when the owner asks.

## Output

Side-by-side table (key · EN · ES · notes), plus anything a native speaker should confirm.

## Rules

- A native Miami Spanish speaker reviews final public text.
- Don't machine-translate menu descriptions without review.
