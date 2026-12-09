---
name: accessibility-wcag22
description: "Design, build and check the Miami Coffee Co. app to WCAG 2.2 Level AA: contrast, visible and unobscured focus, 24 px minimum (44 px house rule) targets, labels, live regions, reflow, reduced motion and never colour alone. Use for every page, component, copy change and review."
---

# Accessibility (WCAG 2.2 AA)

Source: `docs/05-testing-and-accessibility.md`, W3C WCAG 2.2.

## Checklist

- [ ] Contrast: text ≥ 4.5:1, large text and UI parts ≥ 3:1, including text on glass.
- [ ] Not colour alone: the iced/hot pick shows a word and an icon with alt text. The diff shows `+`/`−`.
- [ ] Keyboard: everything reachable and operable. Logical order. No traps.
- [ ] Focus visible (2 px+ ring) and **not hidden** by sticky bars (`scroll-padding`).
- [ ] Targets ≥ 24 × 24 CSS px (2.5.8 AA). House rule is 44 × 44.
- [ ] Names: every input has a `<label>`. Icon buttons have `aria-label`. Links say where they go.
- [ ] Structure: one `<h1>`, ordered headings, landmarks, `lang="en"` (and `lang="es"` on Spanish).
- [ ] Live updates: chat `aria-live="polite"`. Status messages announced without moving focus.
- [ ] Reflow at 320 px and 200% zoom. Pinch-zoom never disabled.
- [ ] `prefers-reduced-motion` and `prefers-reduced-transparency` respected.
- [ ] Menu and hours readable as text (prices as "$4.50", times with am/pm).

## How to check

Automated: axe via Playwright on every page and state. Manual: keyboard pass, VoiceOver (iPhone), TalkBack (Android). Automated tools miss many issues, so do both.

Report findings as: criterion · where · impact · fix.
