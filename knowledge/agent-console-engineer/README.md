# Knowledge: Agent Console engineer (`agent-console-engineer`)

`agent-console-engineer` reads **every file in this folder before answering** and prefers it over memory. If a note conflicts with an owner decision (D1–D11 in `docs/README.md`), the decision wins and the note gets fixed.

Notes were written on 2026-12-09 from the official sources listed in each file. Recheck a source before relying on a number that may have changed.

## Reference notes (`docs/`)

- [claude-messages-api.md](docs/claude-messages-api.md): Claude Messages API: request, response, models
  - Source: https://platform.claude.com/docs/en/api/messages
  - Source: https://platform.claude.com/docs/en/models/overview
  - Source: https://platform.claude.com/docs/en/api/overview
- [claude-streaming-and-tools.md](docs/claude-streaming-and-tools.md): Claude streaming events and tool use
  - Source: https://platform.claude.com/docs/en/build-with-claude/streaming
  - Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- [github-contents-and-commits.md](docs/github-contents-and-commits.md): GitHub REST: read file contents and commit to main
  - Source: https://docs.github.com/en/rest/repos/contents
  - Source: https://docs.github.com/en/rest/git/commits
  - Source: https://docs.github.com/en/rest/git/refs
  - Source: https://docs.github.com/en/rest/git/trees
  - Source: https://docs.github.com/en/rest/about-the-rest-api/api-versions

## Worked examples (`examples/`)

- [01-sse-parser.mjs](examples/01-sse-parser.mjs): parse Claude's server-sent events, collecting text and a streamed tool call. Run from the repo root: `node knowledge/agent-console-engineer/examples/01-sse-parser.mjs`. **Ran and passed 2026-12-09**
- [02-approve-commit.mjs](examples/02-approve-commit.mjs): the Approve step: one atomic commit on main via git refs/commits/trees, with a 409 and zero writes if main moved. Run from the repo root: `node knowledge/agent-console-engineer/examples/02-approve-commit.mjs`. **Ran and passed 2026-12-09**
- [03-propose-and-sign.mjs](examples/03-propose-and-sign.mjs): apply a `propose_menu_change` call to `data/menu.json`, validate it with Ajv, enforce the D5 allowlist, sign it with HMAC and verify on Approve. Run from the repo root: `node knowledge/agent-console-engineer/examples/03-propose-and-sign.mjs`. **Ran and passed 2026-12-09**

## Adding to this folder

- Put new reference notes in `docs/`, with the source link and the date you checked it at the top.
- Put worked examples in `examples/`. Keep them small and correct, and run code before committing it.
- Owner documents (quotes, menus, decisions) can go here too. Start the file name with the date, e.g. `2027-01-15-final-menu.md`.
- Never store passwords, API keys, tokens or personal data. The repo is public.
