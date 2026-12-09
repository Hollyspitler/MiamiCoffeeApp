# Knowledge: Software architect (`software-architect`)

`software-architect` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [architecture-decision-records.md](docs/architecture-decision-records.md): Architecture decision records (ADRs)
  - Source: https://adr.github.io/
- [platform-constraints.md](docs/platform-constraints.md): Platform constraints that shape the architecture
  - Source: https://docs.netlify.com/build/functions/configuration/
  - Source: https://docs.netlify.com/build/functions/api/
  - Source: https://docs.netlify.com/manage/routing/headers/
  - Source: https://docs.netlify.com/build/environment-variables/overview/
  - Source: https://docs.netlify.com/deploy/create-deploys/
  - Source: https://www.anthropic.com/engineering/building-effective-agents

## Worked examples (`examples/`)

- [01-adr-0001-approve-commits-to-main.md](examples/01-adr-0001-approve-commits-to-main.md): 0001. Agent Console "Approve" commits straight to main
- [02-api-contracts.mjs](examples/02-api-contracts.mjs): the /api/* contracts as executable checks. Builders and QA run responses through these: `/api/availability`, `/api/nutrition/estimate`, `/api/agents`, Approve. Run from the repo root: `node knowledge/software-architect/examples/02-api-contracts.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
