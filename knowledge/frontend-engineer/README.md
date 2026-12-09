# Knowledge: Front-end engineer (`frontend-engineer`)

`frontend-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [dates-numbers-and-language.md](docs/dates-numbers-and-language.md): Shop date, prices and language with `Intl`
  - Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat
  - Source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
  - Source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang
- [safe-rendering-and-csp.md](docs/safe-rendering-and-csp.md): Safe rendering and Content Security Policy
  - Source: https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML
  - Source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP

## Worked examples (`examples/`)

- [01-sold-out-today.mjs](examples/01-sold-out-today.mjs): the shop-day key in Miami time (whatever the phone's zone) and merging `/api/availability` over `menu.json`, with stale-day and offline fallbacks. Run from the repo root: `node knowledge/frontend-engineer/examples/01-sold-out-today.mjs`. **Ran and passed 2026-12-09**
- [02-render-safely.mjs](examples/02-render-safely.mjs): why menu/agent text goes in with textContent, not innerHTML (MDN's img-onerror case). Run from the repo root: `node knowledge/frontend-engineer/examples/02-render-safely.mjs`. **Ran and passed 2026-12-09**
- [03-prices-and-lang.mjs](examples/03-prices-and-lang.mjs): bilingual menu row data → prices in USD for both languages, and the right lang attribute. Run from the repo root: `node knowledge/frontend-engineer/examples/03-prices-and-lang.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
