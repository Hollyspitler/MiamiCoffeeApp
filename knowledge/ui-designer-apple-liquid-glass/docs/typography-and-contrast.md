# Typography and colour contrast (Apple HIG + WCAG)

Sources (checked 2026-12-09):
- Apple HIG, Typography: https://developer.apple.com/design/human-interface-guidelines/typography
- Apple HIG, Accessibility: https://developer.apple.com/design/human-interface-guidelines/accessibility
- W3C WCAG 2.2, contrast (1.4.3, 1.4.11): https://www.w3.org/TR/WCAG22/

## Sizes (HIG)

| Platform | Default | Minimum |
|---|---|---|
| iOS, iPadOS | **17 pt** | **11 pt** |

If a custom font is thin, go larger than these. Support enlarging text to **at least 200%** (Dynamic Type on native, rem units + browser text zoom on the web).

### iOS text styles at the default ("Large") size

| Style | Weight | Size | Leading | Emphasized |
|---|---|---|---|---|
| Large Title | Regular | 34 | 41 | Bold |
| Title 1 | Regular | 28 | 34 | Bold |
| Title 2 | Regular | 22 | 28 | Bold |
| Title 3 | Regular | 20 | 25 | Semibold |
| Headline | Semibold | 17 | 22 | Semibold |
| Body | Regular | 17 | 22 | Semibold |
| Callout | Regular | 16 | 21 | Semibold |
| Subhead | Regular | 15 | 20 | Semibold |
| Footnote | Regular | 13 | 18 | Semibold |
| Caption 1 | Regular | 12 | 16 | Semibold |
| Caption 2 | Regular | 11 | 13 | Semibold |

On the web, 1 pt in this table ≈ 1 CSS px on iPhone. We map them to `rem` (16 px root), so Body = `1.0625rem`, and they scale with the user's text size. `examples/02-type-scale.mjs` generates the tokens.

Font stack: `-apple-system, system-ui, "Segoe UI", Roboto, sans-serif`. That gives SF on Apple devices without shipping Apple's font files.

## Contrast

The HIG's Accessibility page uses these WCAG AA values (as Apple's Accessibility Inspector does):

| Text size | Weight | Minimum ratio |
|---|---|---|
| Up to 17 pt | All | **4.5:1** |
| 18 pt | All | 3:1 |
| All | Bold | 3:1 |

WCAG 2.2 itself: 4.5:1 for normal text, 3:1 for large text (≥ 18 pt or ≥ 14 pt bold) and for UI components and graphics (1.4.11). **Our house rule is 4.5:1 for all text**, because prices and allergens are small text that matters.

- Check light **and** dark mode, and offer more contrast under `prefers-contrast: more` (the HIG's "Increase Contrast").
- **Never convey information with colour alone.** Pair colour with text, shape or icon (HIG Accessibility, "Convey information with more than color alone").
- Relative luminance and contrast formula: WCAG "relative luminance" and "contrast ratio" definitions, implemented in `examples/01-contrast-check.mjs`.
