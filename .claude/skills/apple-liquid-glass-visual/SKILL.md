---
name: apple-liquid-glass-visual
description: "Translate Apple's Liquid Glass look (translucent layered materials, blur, light, depth, rounded shapes) to CSS for the Miami Coffee Co. PWA, with solid fallbacks for reduced transparency, low contrast and weak devices. Use for the visual style of bars, cards, sheets, buttons and the drink-pick hero."
---

# Liquid Glass visual design (on the web)

Liquid Glass is Apple's design language introduced in 2025: translucent material that refracts and reflects what's behind it, floats above content, and adapts to light and dark. On the web we approximate it. We never copy Apple's assets or imply Apple endorses us. Check Apple's HIG "Materials" pages for the current guidance.

## Where glass goes

- **Controls and navigation float on glass:** top bar, bottom tab bar, install hint, the drink-pick card's chip, sheets.
- **Content stays solid:** menu text, prices, hours, chat messages. Glass on glass is avoided.

## CSS recipe

```css
.glass {
  background: color-mix(in srgb, var(--surface) 55%, transparent);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid color-mix(in srgb, white 35%, transparent);
  box-shadow: 0 8px 24px rgb(0 0 0 / .12), inset 0 1px 0 rgb(255 255 255 / .35);
  border-radius: var(--radius-l);
}
@supports not (backdrop-filter: blur(1px)) { .glass { background: var(--surface); } }
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass { background: var(--surface); backdrop-filter: none; }
}
```

## Rules

- Text on glass must still meet 4.5:1. Test over the busiest photo behind it. If it fails, add tint or go solid.
- Motion is subtle and respects `prefers-reduced-motion`.
- Keep blur layers few (performance on older phones).
- Brand warmth over chrome: coffee browns, cream, a Miami accent (sea-glass teal or sunset coral), set as tokens with `ux-designer-apple-hig` and `coffee-business-advisor`.
- Deliver: tokens, a component sheet (CSS + states: default, pressed, focus, disabled) and light and dark examples.
