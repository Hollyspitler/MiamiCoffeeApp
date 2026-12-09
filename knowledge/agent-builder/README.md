# Knowledge: Meta agent that builds and improves agents and skills (`agent-builder`)

`agent-builder` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [skill-files.md](docs/skill-files.md): Skill files: format, loading, limits
  - Source: https://code.claude.com/docs/en/skills
- [subagent-files.md](docs/subagent-files.md): Subagent files: locations, frontmatter, skills preloading
  - Source: https://code.claude.com/docs/en/sub-agents

## Worked examples (`examples/`)

- [01-add-an-agent.md](examples/01-add-an-agent.md): Example 1: adding a new agent end to end
- [02-lint-frontmatter.mjs](examples/02-lint-frontmatter.mjs): lint agent and skill frontmatter for the mistakes Claude Code ignores silently:. Run from the repo root: `node knowledge/agent-builder/examples/02-lint-frontmatter.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
