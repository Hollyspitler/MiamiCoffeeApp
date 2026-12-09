# Tab bars and navigation (Apple HIG)

Source: Apple HIG, Tab bars (checked 2026-12-09; changelog: Liquid Glass guidance July 28 / Dec 16, 2025, terminology update June 8, 2026)
https://developer.apple.com/design/human-interface-guidelines/tab-bars

## What Apple says

- A tab bar lets people **navigate between top-level sections** and keeps each section's navigation state.
- **Navigation, not actions.** Controls that act on the current view belong in a toolbar.
- **Keep the tab bar visible** across sections. Hiding it makes people forget where they are. The exception is a modal view covering it.
- **Use the number of tabs the app needs.** Fewer tabs are easier. **Avoid overflow tabs**: on iOS the trailing tab becomes "More", which hides content.
- **Don't disable or hide tab buttons** when their content is unavailable. Explain why the section is empty instead.
- **Include tab labels**, single words where possible. Prefer filled symbols or icons. In compact views the icon sits above the label.
- **Badges** (red oval) only for critical information.
- **Don't colour tab labels like the content background.** Prefer a monochrome tab bar or a clearly different accent.
- **iOS:** the tab bar **floats above content at the bottom** on a **Liquid Glass** background, with content peeking through. It can minimize on scroll when it has an accessory. A **search tab** can sit at the trailing end.
- **iPadOS:** the tab bar sits near the top and can convert to a sidebar.

## Our navigation (web app)

| Tab | Label (EN / ES) | Content |
|---|---|---|
| 1 | **Menu / Menú** | Categories, item cards (photo, sizes, prices, Cal, allergens, sold out); tap opens the item sheet |
| 2 | **Search / Buscar** | Search field, filter chips (category, diet, allergen-free, under N Cal, caffeine), results with a live count |
| 3 | **Info / Info** | Allergen and cross-contact notice, the 2,000-calorie statement, the tax line, language, install hint, USDA credit, console link |

- Three tabs, one word each, never hidden, never disabled. If the menu fails to load, the Menu tab still opens and explains ("Menu couldn't load — showing the last saved menu").
- The tab bar is `<nav aria-label="Main">` with links. The current tab gets `aria-current="page"`. Icons are decorative (`aria-hidden="true"`), so the label text is the accessible name.
- Tab bar on glass (Sable's `.glass`), fixed to the bottom with `padding-bottom: env(safe-area-inset-bottom)`.
- **Item detail is a sheet**, not a tab: it slides up over the Menu or Search tab, keeps the tab bar's place, and closes with a 44 pt Close button or a swipe.
- The **Agent Console is not a tab**: a discreet "Console" link (sign-in with Supabase, D8; only `super_admin` gets in, D9) at the end of Info, so customers aren't confused. It's still reachable by keyboard and screen reader.
- Actions ("Install app", "Clear filters") are buttons inside the page, never tabs.

See `examples/03-tab-bar.html` and `examples/03-check-tab-bar.mjs`.
