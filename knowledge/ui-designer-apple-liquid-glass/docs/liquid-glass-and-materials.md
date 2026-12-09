# Liquid Glass and materials (Apple HIG)

Source: Apple Human Interface Guidelines, Materials (checked 2026-12-09; page changelog: "Added guidance for Liquid Glass" June 9, 2025, updated September 9, 2025)
https://developer.apple.com/design/human-interface-guidelines/materials

## What Apple says

- A **material** creates depth, layering and hierarchy between foreground (text, controls) and background (content, colour).
- Apple platforms have two kinds: **Liquid Glass** and **standard materials**.
- **Liquid Glass** forms a distinct functional layer for **controls and navigation** (tab bars, sidebars) that **floats above the content layer**. Content scrolls and peeks through beneath while controls stay legible.
- **"Don't use Liquid Glass in the content layer."** Use standard materials for content-layer elements such as app backgrounds. Exception: transient controls in content (sliders, toggles) take on a glass look while being touched.
- **"Use Liquid Glass effects sparingly."** Overuse on custom controls distracts from content. Limit it to the most important functional elements.
- **Two variants:**
  - **Regular** blurs and adjusts the luminosity of what's behind it to keep text legible. Most system components use it. Use it when the background could hurt legibility or the component has a lot of text (alerts, sidebars, popovers).
  - **Clear** is highly translucent, for components floating over **visually rich media** (photos, video). Only use clear over rich backgrounds.
  - For clear glass over **bright** content, consider a **dark dimming layer at 35% opacity**. Over dark content you don't need one.
- Both variants change with system settings: a preferred glass look, **Reduce Transparency**, **Increase Contrast**.
- **Standard materials** (iOS: ultra-thin, thin, regular (default), thick) are for structure **inside the content layer**. Thicker = more opaque = better contrast for fine text. Thinner = more context visible.
- Choose materials by **meaning, not by the colour they seem to add**, because system settings change their look.
- Put **vibrant** (high-contrast) colours on top of materials. Apple advises against the lowest-contrast label level on thin and ultra-thin materials.

## Translating to our web app

| Apple concept | Our CSS |
|---|---|
| Liquid Glass (regular), floating controls | `.glass`: `backdrop-filter: blur(20px) saturate(160%)` + semi-opaque tinted surface + hairline border + soft shadow. Used for the **tab bar, top bar, filter chips, install hint and sheet chrome only** |
| Clear glass over the item-sheet photo (close button, grabber) | `.glass-clear` + a `rgb(0 0 0 / .35)` dimming layer when the photo is bright (`examples/03-glass-legibility.mjs` shows why) |
| Standard materials in content | Solid or near-solid `--surface` cards for item cards, prices, calories, allergens, chat bubbles and the proposal diff. **No glass on content** |
| Reduce Transparency / Increase Contrast | `@media (prefers-reduced-transparency: reduce), (prefers-contrast: more)` → solid surface, no blur |
| Scroll edge effect | Fade or blur content under the floating bars instead of a hard solid bar |

Rules we follow because of the above: glass never sits on glass, glass is never the background of a price or allergen, and every glass component has a solid fallback. We don't use Apple's logos, SF Symbols artwork or anything implying Apple endorsement.
