# Knowledge: QA and test engineer (`qa-engineer`)

`qa-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D3 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [mocking-and-accessibility-testing.md](docs/mocking-and-accessibility-testing.md): Mocking APIs and automated accessibility checks
  - Source: https://playwright.dev/docs/mock
  - Source: https://playwright.dev/docs/accessibility-testing
- [playwright-config-and-devices.md](docs/playwright-config-and-devices.md): Playwright: config, devices, local server, browsers
  - Source: https://playwright.dev/docs/emulation
  - Source: https://playwright.dev/docs/test-webserver
  - Source: https://playwright.dev/docs/browsers

## Worked examples (`examples/`)

- [02-menu-json.test.mjs](examples/02-menu-json.test.mjs): unit tests for menu content with Node's built-in test runner (no dependencies). Run from the repo root: `node --test knowledge/qa-engineer/examples/02-menu-json.test.mjs`. **Ran and passed 2026-12-09**
- [e2e/](examples/e2e/): Playwright end-to-end suite (fixture site, config, spec). Run: `cd knowledge && npm run examples:e2e`. Result 2026-12-09: 10/10 passed on iPhone 13 and Pixel 7 viewports

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
