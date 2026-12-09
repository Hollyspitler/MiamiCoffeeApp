# Knowledge: Netlify platform engineer (`netlify-engineer`)

`netlify-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [functions-and-limits.md](docs/functions-and-limits.md): Netlify Functions: files, syntax, routing, limits
  - Source: https://docs.netlify.com/build/functions/get-started/
  - Source: https://docs.netlify.com/build/functions/api/
  - Source: https://docs.netlify.com/build/functions/configuration/
- [headers-and-env-vars.md](docs/headers-and-env-vars.md): Custom headers and environment variables
  - Source: https://docs.netlify.com/manage/routing/headers/
  - Source: https://docs.netlify.com/build/environment-variables/overview/
  - Source: https://docs.netlify.com/build/environment-variables/secrets-controller/

## Worked examples (`examples/`)

- [01-function-handler.mjs](examples/01-function-handler.mjs): a modern Netlify Function (default export + config) that sets its OWN headers and answers 405 for wrong methods. Run from the repo root: `node knowledge/netlify-engineer/examples/01-function-handler.mjs`. **Ran and passed 2026-12-09**
- [02-check-netlify-toml.mjs](examples/02-check-netlify-toml.mjs): lint our netlify.toml: build/publish/functions set, security headers present, sw.js not cached, no secrets. Run from the repo root: `node knowledge/netlify-engineer/examples/02-check-netlify-toml.mjs`. **Ran and passed 2026-12-09**
- [03-streaming-function.mjs](examples/03-streaming-function.mjs): a streaming Function (ReadableStream body) that stops itself before Netlify's. Run from the repo root: `node knowledge/netlify-engineer/examples/03-streaming-function.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
