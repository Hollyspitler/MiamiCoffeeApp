# Knowledge: Coffee-shop business advisor (carried over from Experts21) (`coffee-business-advisor`)

`coffee-business-advisor` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D3 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [brand-and-positioning.md](docs/brand-and-positioning.md): Brand and positioning (carried over from Experts21)
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/07-marketing.md
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/03-competitors.md
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/.claude/skills/brand-messaging/SKILL.md
- [menu-and-pricing-direction.md](docs/menu-and-pricing-direction.md): Menu and pricing direction (carried over from Experts21)
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/07-marketing.md
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/04-costs.md
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/03-competitors.md
- [miami-customers.md](docs/miami-customers.md): Miami customers (carried over from Experts21)
  - Source: https://github.com/Hollyspitler/Experts21/blob/main/docs/02-target-customers.md

## Worked examples (`examples/`)

- [01-draft-menu.json](examples/01-draft-menu.json): 01-draft-menu.json
- [02-price-check.mjs](examples/02-price-check.mjs): sense-check a draft menu against the Experts21 price ranges and the $8.50 ticket goal. Run from the repo root: `node knowledge/coffee-business-advisor/examples/02-price-check.mjs`. **Ran and passed 2026-12-09**
- [03-copy-review.md](examples/03-copy-review.md): Example 3: reviewing drink-pick copy for brand, truth and Spanish

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
