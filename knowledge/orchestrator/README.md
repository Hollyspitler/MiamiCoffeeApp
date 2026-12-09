# Knowledge: Project lead and orchestrator (`orchestrator`)

`orchestrator` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [orchestration-patterns.md](docs/orchestration-patterns.md): Orchestration patterns (Anthropic)
  - Source: https://www.anthropic.com/engineering/building-effective-agents
- [subagents-parallel-and-handoffs.md](docs/subagents-parallel-and-handoffs.md): Claude Code subagents: how the orchestrator runs the team
  - Source: https://code.claude.com/docs/en/sub-agents

## Worked examples (`examples/`)

- [01-plan-waves.mjs](examples/01-plan-waves.mjs): turn a request's sub-tasks into parallel "waves". Everything in a wave is briefed in ONE turn;. Run from the repo root: `node knowledge/orchestrator/examples/01-plan-waves.mjs`. **Ran and passed 2026-12-09**
- [02-handoff-router.mjs](examples/02-handoff-router.mjs): read the "### Handoff" blocks experts return and decide the next briefs. Run from the repo root: `node knowledge/orchestrator/examples/02-handoff-router.mjs`. **Ran and passed 2026-12-09**
- [03-worked-request.md](examples/03-worked-request.md): Example 3: a full orchestrated request, start to finish

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
