# Design samples (for the owner's and professor's review; not live)

Three visual directions for Miami Coffee Co., shown as "skins" over the real site so every page, the menu and
Allergy Safe Mode look the way they would ship. Nothing here is loaded by the live site.

| Folder | Direction | Feel |
|---|---|---|
| `1-editorial/` | Editorial minimal | Full-bleed photos, quiet serif, lots of white, ocean-teal accent |
| `2-warm-miami/` | Warm Miami | Sunset colors, bold type, rounded shapes, flamingo-pink accent |
| `3-dark-luxe/` | Dark luxe | Deep espresso, gold accent, moody light, evening specialty bar |

Each folder has `theme.css` (loaded after `public/styles.css`) and its own placeholder art (`hero.svg`, `item.svg`,
`story.svg`), drawn for this project: no other café's photos, logos or designs. Real shop photos replace them.

Regenerate the screenshots: `npm run build && node scripts/design-samples.mjs` (output: `design-samples/screenshots/`).
Fonts in the screenshots are the build machine's (Caladea, Inter); on phones the system serif and SF/Roboto show.
When the owner picks one, its `theme.css` is merged into `public/styles.css` and checked for WCAG AA contrast and the full test suite.
