---
name: design-tokens
description: "Keep colour, type, spacing, radius, blur, elevation and motion as named CSS custom properties with light and dark values, checked for contrast, for the Miami Coffee Shop Menu. Use when choosing or changing any visual value, including price, calorie and allergen text styles."
---

# Design tokens

Tokens live at the top of `public/styles.css` (mirrored in `docs/design/tokens.md` once it exists).

```css
:root {
  --color-espresso: #3B2416;  --color-cream: #FFF8F0;
  --color-accent: #1F8A84;    /* placeholder Miami accent */
  --surface: var(--color-cream); --on-surface: var(--color-espresso);
  --on-surface-muted: #5C4A3D; /* ≥ 4.5:1 on cream: safe for allergen and calorie text */
  --font-body: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif;
  --step-0: 1.0625rem; --step-1: 1.25rem; --step-2: 1.75rem; --step-3: 2.125rem;
  --space-1: .25rem; --space-2: .5rem; --space-3: .75rem; --space-4: 1rem; --space-6: 1.5rem;
  --radius-s: 10px; --radius-l: 22px; --blur-glass: 20px;
  --tap: 44px; --ease: cubic-bezier(.2,.8,.2,1); --dur: 200ms;
}
@media (prefers-color-scheme: dark) {
  :root { --surface: #1C1410; --on-surface: #F5EDE4; --on-surface-muted: #CDBFB2; }
}
```

## Rules

- Components use tokens only. No raw hex or px in component CSS.
- Every text/background pair ≥ 4.5:1 (body) or ≥ 3:1 (large text, UI). Record the ratio next to the pair.
- Calorie text is never smaller than the price or name it sits next to (FDA format, `fda-calorie-format`), so `--step-0` is the floor for both.
- Colours are placeholders until `coffee-business-advisor` confirms the brand.
- A token change is a design change: Sable proposes, Wren checks usability, QA re-runs axe.
