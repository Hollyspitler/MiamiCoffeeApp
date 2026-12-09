# Miami Coffee Co. app: the expert team

This repo builds **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co. on Netlify: a static front end plus Netlify Functions (Claude, GitHub, USDA FoodData Central, Netlify Blobs), with **no other servers**. `data/menu.json` (validated by a JSON Schema) is the single source of truth. Staff use an **Agent Console** to chat with the expert agents below. An agent's proposed menu change is committed to `main` only when the **owner** clicks **Approve**.

> **Scope changed on 2026-12-09 (decision D4):** the weather "drink pick" was dropped. `docs/01`–`05` describe the menu app. The team files below still reflect the earlier scope and are being updated (see "Next" in `docs/README.md`).

## Read first

| Path | What it is |
|---|---|
| `docs/README.md` | Index, **owner decisions D1–D7**, open questions |
| `docs/01`–`05` | Menu data model (+ `docs/samples/` schema and tests) · installability and offline · architecture · Agent Console and security · testing and accessibility |
| `docs/expert-roster.md` | **Source of truth** for the team: 13 agents, 32 skills, who uses which, who does what |
| `.claude/agents/<group>/<agent-id>.md` | The 13 project subagents |
| `.claude/skills/<skill-id>/SKILL.md` | The 32 project skills, preloaded into agents through each agent's `skills:` field |
| `knowledge/<agent-id>/` | Each agent's own reference notes (`docs/`, with source links) and worked examples (`examples/`). Agents read their whole folder before answering |
| `knowledge/README.md` | Index of the knowledge folders. `cd knowledge && npm install && npm run examples` runs every worked example (30/30 passed on 2026-12-09) |
| `scripts/validate_team.py` | Checks that roster, agents, skills and knowledge folders agree. Run it after any team change |

**Owner decisions:** **D1** Approve commits straight to `main` (which redeploys production). **D2** Netlify Free plan. **D3** fine-grained GitHub personal access token (this repo only, Contents read/write). **D4** menu app only. **D5** the console edits content only (`data/menu.json`, `public/images/menu/`). **D6** staff chat with a shared password, and only the owner approves. **D7** every agent has a name and personality. Don't reopen them without a decision memo.

## The team

- **Orchestrator:** `orchestrator` plans the work, runs experts, relays handoffs, reconciles conflicts and returns one answer.
- **Meta agent:** `agent-builder` creates and improves agents and skills and keeps the roster in sync.
- **Architecture and platform:** `software-architect`, `netlify-engineer`, `security-engineer`
- **Build:** `frontend-engineer`, `pwa-mobile-engineer`, `open-meteo-integration`, `agent-console-engineer`
- **Design:** `ui-designer-apple-liquid-glass` (**Sable**), `ux-designer-apple-hig` (**Wren**)
- **Quality:** `qa-engineer`
- **Business:** `coffee-business-advisor` (carried over from the owner's Experts21 business team)

"Ask Sable" means `@ui-designer-apple-liquid-glass`. "Ask Wren" means `@ux-designer-apple-hig`.

## How the team works

1. **The orchestrator runs experts in parallel.** It splits a request into sub-tasks and briefs every independent expert **in the same turn**, so they work at the same time. It runs only dependent work in order (design → build → test → deploy).
2. **Agents hand work to each other through the orchestrator.** Only `orchestrator` has the `Agent` tool. Every other agent has `disallowedTools: Agent`, so experts never call each other directly. Each expert ends its work with a `### Handoff` block (to, why, inputs, blocking). The orchestrator reads it and briefs the next agent with those inputs. All work between agents passes through the orchestrator, which keeps one record of who did what. The loop runs at most 3 rounds.
3. **Reviews are built in.** `security-engineer` reviews anything touching Functions, secrets, auth, headers, `netlify.toml` or the console. `qa-engineer` gives a pass or fail before anything ships. `coffee-business-advisor` checks customer-facing words, prices and menu.
4. **Every push to `main` deploys production.** Run the `release-checklist` skill first. Agent proposals in the deployed console go through `proposal-review` before the owner clicks Approve.

## How to route requests (instructions for Claude in this repo)

- **A request that spans more than one area, any `@team` message, or any handoff** → delegate to `orchestrator` and pass the user's message through unchanged. For a whole session led by the orchestrator, start Claude Code with `claude --agent orchestrator`. Then its `Agent(...)` list limits it to these 12 experts.
- **Starts with one `@agent-id`** (or `@agent-<id>`, "Sable", "Wren") → delegate straight to that expert and return its answer unchanged. If its Handoff names another agent, pass the handoff to `orchestrator`. Don't call the next expert yourself.
- **Two or three `@agent-id`s** → hand the message to `orchestrator` (Panel mode).
- **Add, change, review or retire an agent or skill** → `agent-builder`, then run `python3 scripts/validate_team.py`.
- Simple questions about this repo or the team → answer directly.

## Rules for everyone

- Stay inside the architecture: static files + Netlify Functions. No new server, database, framework or paid service without an architecture decision record and the owner's decision.
- Secrets live only in Netlify environment variables and are read only inside Functions. Never write a key, token or passphrase into the repo, which is **public**, or into logs or chat.
- The Agent Console can only change `data/menu.json` (through schema-validated operations) and `public/images/menu/` (D5). No code, config, docs or `.claude/` files. Code changes happen here in Claude Code with review.
- Check facts that can go stale (limits, model IDs, prices, API fields) against the official docs and the agent's knowledge folder, not memory.
- Write commit messages that say what changed and why.
