---
name: accessibility-wcag22
description: "Design, build and check the Miami Coffee Shop Menu to WCAG 2.2 Level AA: screen-reader-friendly item cards, allergens in words (never colour or icon alone), EN/ES alt text for food photos, contrast in light and dark and over photos, text size and reflow, correct lang, 44 px targets, labelled filters and live result counts, reduced motion. Use for every page, component, copy change and review."
---

# Accessibility (WCAG 2.2 AA)

Source: `docs/05-testing-and-accessibility.md`, W3C WCAG 2.2, Apple HIG Accessibility.

## Checklist

- [ ] Item card: `<article>` + `<h3>` name. Sizes in a small table or `<dl>` ("12 oz, $5.75, 210 calories, 128 milligrams caffeine"). "Sold out today" is text. The card isn't one giant link.
- [ ] Allergens and diet tags as **words**. Any icon has the word next to it. "May contain" is its own labelled line (1.4.1 Use of Color).
- [ ] Food photos: short description of what's shown, in EN **and** ES. Decorative images `alt=""`. Not just the item name.
- [ ] Contrast: text ≥ 4.5:1, large text and UI ≥ 3:1, in light and dark mode and over photos. No muted grey under 4.5:1 for price or allergen text.
- [ ] Text: body ≥ 17 px in `rem`, nothing under 11 px. Reflow at 320 px and 200% zoom. Pinch-zoom never disabled.
- [ ] `lang`: `<html lang>` follows the language switch. Mixed-language text gets its own `lang` (3.1.1, 3.1.2).
- [ ] Targets ≥ 44 × 44 px house rule (2.5.8 AA minimum is 24) for chips, size buttons, language switch.
- [ ] Filters: chips are `<button aria-pressed>`. Sliders labelled with value text. Result count announced `aria-live="polite"`.
- [ ] Focus visible and **not hidden** by sticky bars (`scroll-padding`). Keyboard reachable, no traps.
- [ ] Console: chat `role="log"` + `aria-live="polite"`. Diff not by colour alone.
- [ ] `prefers-reduced-motion` and `prefers-reduced-transparency` respected.

## How to check

axe via `@axe-core/playwright` (tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) on menu, item detail, filters open, results, Spanish, offline, console. Manual: VoiceOver (iPhone) and TalkBack (Android), one browse → filter → item flow in each language. Automated tools miss many issues, so do both.

Report findings as: criterion · where · impact · fix.
