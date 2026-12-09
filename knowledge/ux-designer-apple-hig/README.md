# Knowledge: Wren, UX designer (Apple HIG) (`ux-designer-apple-hig`)

`ux-designer-apple-hig` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [layout-touch-and-motion.md](docs/layout-touch-and-motion.md): Layout, touch targets, text size and motion (Apple HIG)
  - Source: https://developer.apple.com/design/human-interface-guidelines/layout
  - Source: https://developer.apple.com/design/human-interface-guidelines/accessibility
  - Source: https://www.w3.org/TR/WCAG22/
- [tab-bars-and-navigation.md](docs/tab-bars-and-navigation.md): Tab bars and navigation (Apple HIG)
  - Source: https://developer.apple.com/design/human-interface-guidelines/tab-bars

## Worked examples (`examples/`)

- [01-target-size-audit.mjs](examples/01-target-size-audit.mjs): audit planned controls against HIG (44×44 default, 28×28 minimum, 12/24 pt spacing). Run from the repo root: `node knowledge/ux-designer-apple-hig/examples/01-target-size-audit.mjs`. **Ran and passed 2026-12-09**
- [02-allergy-filter-flow.md](examples/02-allergy-filter-flow.md): Example 2: "dairy-free under 200 calories", search, filters, item sheet, allergens, sold out, offline and Spanish, worked through with HIG and WCAG rules, with an EN/ES copy table
- [03-check-tab-bar.mjs](examples/03-check-tab-bar.mjs): check: parse the tab bar markup and verify the HIG + accessibility rules from docs/tab-bars-and-navigation.md. Run from the repo root: `node knowledge/ux-designer-apple-hig/examples/03-check-tab-bar.mjs`. **Ran and passed 2026-12-09**
- [03-tab-bar.html](examples/03-tab-bar.html): HIG-style bottom tab bar as accessible web markup (checked by 03-check-tab-bar.mjs).

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
