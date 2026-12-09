---
name: apple-liquid-glass-visual
description: "Translate Apple's Liquid Glass look (translucent layered materials, blur, light, depth, rounded shapes) to CSS for the Miami Coffee Shop Menu, with solid fallbacks for reduced transparency, higher contrast and weak devices. Use for the visual style of the tab bar, top bar, filter chips, sheets, buttons and the item photo header."
---

# Liquid Glass visual design (on the web)

Liquid Glass is Apple's design language introduced in 2025: translucent material that refracts and reflects what's behind it, floats above content, and adapts to light and dark. On the web we approximate it. We never copy Apple's assets or imply Apple endorses us. Check Apple's HIG "Materials" guidance for current advice.

## Where glass goes

- **Controls and navigation float on glass:** top bar, bottom tab bar, filter chip row, the item sheet's grabber and header over the photo, install hint.
- **Content stays solid:** item cards, prices, calories, allergen lines, the allergen notice, chat messages. No glass on glass.

## CSS recipe

```css
.glass {
  background: color-mix(in srgb, var(--surface) 55%, transparent);
  backdrop-filter: blur(var(--blur-glass)) saturate(160%);
  -webkit-backdrop-filter: blur(var(--blur-glass)) saturate(160%);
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

- Text on glass still meets 4.5:1. Test over the busiest menu photo behind it. If it fails, add tint or go solid.
- Allergen and price text is never placed on glass.
- Motion is subtle and respects `prefers-reduced-motion`. Keep blur layers few (older phones).
- Brand warmth over chrome: coffee browns, cream, a Miami accent, as tokens agreed with Wren and `coffee-business-advisor`.
- Deliver: tokens, a component sheet (CSS + default, pressed, focus, disabled), light and dark examples.
