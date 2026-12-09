# Layout, touch targets, text size and motion (Apple HIG)

Sources (checked 2026-12-09):
- Apple HIG, Layout: https://developer.apple.com/design/human-interface-guidelines/layout
- Apple HIG, Accessibility: https://developer.apple.com/design/human-interface-guidelines/accessibility
- W3C WCAG 2.2 (2.5.8 Target Size Minimum): https://www.w3.org/TR/WCAG22/

## Layout (HIG)

- **Order content by importance.** People read top to bottom, leading to trailing, so the most important items go near the top. For us that's the item name, price and calories on each card, then allergens, then the description.
- **Align** to make scanning easy, **indent** for hierarchy, **group** related items (space, containers, separators).
- **Progressive disclosure:** show less up front and reveal more on demand (the card shows name, price, Cal and allergens; the item sheet adds options, caffeine, sugar and the full description).
- **Differentiate controls from content** with Liquid Glass for controls and a scroll-edge effect instead of solid bars. Full-screen background content extends under the bars.
- **Respect safe areas** so the Dynamic Island, status bar and home indicator don't cover content or controls. On the web: `viewport-fit=cover` + `env(safe-area-inset-*)`.
- **Be ready for text-size changes:** let side-by-side items stack and rows grow instead of clipping.
- Base layout on available space (size classes), not device type.

## Touch and spacing (HIG Accessibility)

| Platform | Default control size | Minimum |
|---|---|---|
| iOS, iPadOS | **44 × 44 pt** | 28 × 28 pt |

- Spacing matters as much as size: about **12 pt padding** around bezeled controls and about **24 pt** around borderless ones.
- WCAG 2.2 AA (2.5.8): targets at least **24 × 24 CSS px** or enough spacing. **Our rule: 44 × 44 px for every target**, which meets both.
- Support simple gestures and **offer an on-screen alternative to every gesture** (e.g. a Close button as well as swipe-to-dismiss).

## Text (HIG Accessibility / Typography)

- iOS default **17 pt**, minimum **11 pt**. Thin fonts need larger sizes.
- Let people enlarge text **to at least 200%**.

## Motion and time (HIG Accessibility)

- With **Reduce Motion**: cut automatic and repeating animation, tighten springs, replace sliding and zooming transitions with **fades**, and don't animate into or out of blurs. On the web: `@media (prefers-reduced-motion: reduce)`.
- **Minimize time-boxed UI.** Don't auto-dismiss toasts on a timer. Prefer an explicit dismiss, which matters for the install hint and "Deploying…" status.
- Don't autoplay audio or video without controls.
- For hard-to-undo actions, HIG's Assistive Access guidance says to ask for confirmation. Our **Approve** step shows exactly what will change first, then asks for the 6-digit authenticator code (TOTP step-up to `aal2`, D11 proposed; the old passphrase is retired by D8–D10).

## Colour and VoiceOver

- Convey information with more than colour: add shapes, icons or text. Iced/hot shows a word, and allergens are words.
- Describe the interface for VoiceOver: icon-only buttons need labels.

See `examples/01-target-size-audit.mjs` and `examples/02-allergy-filter-flow.md`.
