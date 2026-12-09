# Knowledge: Sable, UI designer (Apple Liquid Glass) (`ui-designer-apple-liquid-glass`)

`ui-designer-apple-liquid-glass` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [liquid-glass-and-materials.md](docs/liquid-glass-and-materials.md): Liquid Glass and materials (Apple HIG)
  - Source: https://developer.apple.com/design/human-interface-guidelines/materials
- [typography-and-contrast.md](docs/typography-and-contrast.md): Typography and colour contrast (Apple HIG + WCAG)
  - Source: https://developer.apple.com/design/human-interface-guidelines/typography
  - Source: https://developer.apple.com/design/human-interface-guidelines/accessibility
  - Source: https://www.w3.org/TR/WCAG22/

## Worked examples (`examples/`)

- [01-contrast-check.mjs](examples/01-contrast-check.mjs): check our colour token pairs against WCAG contrast (formula from the WCAG 2.x definitions). Run from the repo root: `node knowledge/ui-designer-apple-liquid-glass/examples/01-contrast-check.mjs`. **Ran and passed 2026-12-09**
- [02-type-scale.mjs](examples/02-type-scale.mjs): turn the HIG iOS text-style table into rem-based CSS tokens that scale with text zoom. Run from the repo root: `node knowledge/ui-designer-apple-liquid-glass/examples/02-type-scale.mjs`. **Ran and passed 2026-12-09**
- [03-glass-legibility.mjs](examples/03-glass-legibility.mjs): why clear glass over a bright photo needs the HIG's 35% dark dimming layer. Run from the repo root: `node knowledge/ui-designer-apple-liquid-glass/examples/03-glass-legibility.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
