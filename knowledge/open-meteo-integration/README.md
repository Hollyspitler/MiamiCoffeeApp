# Knowledge: Open-Meteo API integration expert (`open-meteo-integration`)

`open-meteo-integration` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D3 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [forecast-endpoint.md](docs/forecast-endpoint.md): Open-Meteo forecast endpoint: parameters, units, time zones
  - Source: https://open-meteo.com/en/docs
- [response-errors-and-caching.md](docs/response-errors-and-caching.md): Response shape, errors, data freshness and caching
  - Source: https://open-meteo.com/en/docs
- [temperature-and-rain-fields.md](docs/temperature-and-rain-fields.md): Temperature, rain and weather-code fields
  - Source: https://open-meteo.com/en/docs

## Worked examples (`examples/`)

- [01-build-request.mjs](examples/01-build-request.mjs): build the Open-Meteo request for the shop. Run from the repo root: `node knowledge/open-meteo-integration/examples/01-build-request.mjs`. **Ran and passed 2026-12-09**
- [02-parse-and-pick.mjs](examples/02-parse-and-pick.mjs): read an Open-Meteo response and turn it into today's drink pick. Run from the repo root: `node knowledge/open-meteo-integration/examples/02-parse-and-pick.mjs`. **Ran and passed 2026-12-09**
- [03-cache-and-fallback.mjs](examples/03-cache-and-fallback.mjs): the /api/weather handler with a timeout, error fallback and cache headers. Run from the repo root: `node knowledge/open-meteo-integration/examples/03-cache-and-fallback.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
