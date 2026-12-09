# Miami Coffee Shop Menu: the expert team

This repo builds **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co. on Netlify: a static front end plus Netlify Functions (Claude, GitHub, USDA FoodData Central, Netlify Blobs), with **no other servers**. `data/menu.json` (validated by a JSON Schema) is the single source of truth. USDA FoodData Central estimates missing nutrition, which stays marked "estimated" until staff confirm it. Netlify Blobs holds "sold out today". Staff chat with the expert agents below in the **Agent Console**, and an agent's proposed menu change is committed to `main` only when the **owner** clicks **Approve**.

## Read first

| Path | What it is |
|---|---|
| `docs/README.md` | Index, **owner decisions D1–D7**, open questions |
| `docs/01`–`05` | Menu data model (+ `docs/samples/` schema, sample menu and tests) · installability and offline · architecture · Agent Console and security · testing and accessibility |
| `docs/expert-roster.md` | **Source of truth** for the team: 14 agents with names and personalities, 37 skills, who uses which, who does what |
| `.claude/agents/<group>/<agent-id>.md` | The 14 project subagents |
| `.claude/skills/<skill-id>/SKILL.md` | The 37 project skills, preloaded into agents through each agent's `skills:` field |
| `knowledge/<agent-id>/` | Each agent's own reference notes (`docs/`, with source links) and worked examples (`examples/`). Agents read their whole folder before answering |
| `knowledge/README.md` | Index of the knowledge folders. `cd knowledge && npm install && npm run examples` runs every worked example (32/32 passed on 2026-12-09, including the Playwright suite) |
| `scripts/validate_team.py` | Checks that roster, agents, skills, personalities and knowledge folders agree. Run it after any team change |
| `README.md` | The app's code layout and commands: `npm run build`, `npm run serve` (local server with fake GitHub, Claude and USDA; local-only staff password `local-staff-password`, owner passphrase `local owner passphrase`), `npm test`, `npm run test:e2e` |
| `docs/setup.md` | Owner's go-live steps: Netlify env vars, hashes, token scope, spend limit, rollback |

**Code:** `data/menu.json` + schema, `public/` (customer app and `public/console/`), `src/sw.js`, `netlify/functions/` (+ `_lib/`), `scripts/`, `tests/unit/` and `tests/e2e/`. After any code change run `npm test` and `npm run test:e2e`. The starter menu's items, prices and nutrition are placeholders the owner must confirm.

**Owner decisions:** **D1** Approve commits straight to `main` (which redeploys production). **D2** Netlify Free plan. **D3** fine-grained GitHub personal access token (this repo only, Contents read/write). **D4** menu app only. **D5** the console edits content only (`data/menu.json` through validated operations, `public/images/menu/`). **D6** staff chat with a shared password, and only the owner approves (owner passphrase). **D7** every agent has a name and personality. Don't reopen them without a decision memo.

## The team

- **Lead and meta** (`lead-and-meta`): `orchestrator` (**Marisol**), `agent-builder` (**Theo**)
- **Architecture and platform** (`architecture-and-platform`): `software-architect` (**Inés**), `netlify-engineer` (**Dario**), `security-engineer` (**Vera**)
- **Build** (`build`): `frontend-engineer` (**Leo**), `pwa-mobile-engineer` (**Kai**), `agent-console-engineer` (**Nadia**)
- **Menu data and compliance** (`menu-and-compliance`): `menu-data-nutrition` (**Rafa**), `food-labeling-compliance` (**Celeste**)
- **Design** (`design`): `ui-designer-apple-liquid-glass` (**Sable**), `ux-designer-apple-hig` (**Wren**)
- **Quality** (`quality`): `qa-engineer` (**Omar**)
- **Business** (`business`): `coffee-business-advisor` (**Lucía**)

Every agent has a first name and a personality (a `## Your personality` section with Name, Voice and Working style), shown in the Agent Console. Staff and the owner can ask for an agent by name: "ask Theo" = `@agent-builder`, "ask Inés" = `@software-architect`, "ask Dario" = `@netlify-engineer`, "ask Vera" = `@security-engineer`, "ask Leo" = `@frontend-engineer`, "ask Kai" = `@pwa-mobile-engineer`, "ask Nadia" = `@agent-console-engineer`, "ask Rafa" = `@menu-data-nutrition`, "ask Celeste" = `@food-labeling-compliance`, "ask Sable" = `@ui-designer-apple-liquid-glass`, "ask Wren" = `@ux-designer-apple-hig`, "ask Omar" = `@qa-engineer`, "ask Lucía" = `@coffee-business-advisor`.

## How the team works

1. **The orchestrator runs experts in parallel.** Marisol splits a request into sub-tasks and briefs every independent expert **in the same turn**, so they work at the same time. Dependent work runs in order (data → labeling review → build → test → deploy).
2. **Agents hand work to each other through the orchestrator.** Only `orchestrator` has the `Agent` tool. Every other agent has `disallowedTools: Agent`, so experts never call each other directly. Each expert ends its work with a `### Handoff` block (to, why, inputs, blocking). The orchestrator reads it and briefs the next agent with those inputs. The loop runs at most 3 rounds.
3. **Reviews are built in.** Every menu change: `menu-data-nutrition` drafts the operations and validates them, `food-labeling-compliance` reviews allergens, calorie formats, diet tags and the tax line, `coffee-business-advisor` checks prices and words. `security-engineer` reviews anything touching Functions, secrets, sign-in, headers, `netlify.toml` or the console. `qa-engineer` gives a pass or fail before anything ships.
4. **Every push to `main` deploys production.** Run the `release-checklist` skill first. Console proposals go through `proposal-review` before the owner clicks Approve.

## How to route requests (instructions for Claude in this repo)

- **A request that spans more than one area, any `@team` message, or any handoff** → delegate to `orchestrator` and pass the user's message through unchanged. For a whole session led by the orchestrator, start Claude Code with `claude --agent orchestrator`. Its `Agent(...)` list limits it to these 13 experts.
- **Starts with one `@agent-id`** (or `@agent-<id>`, or an agent's first name such as "ask Rafa") → delegate straight to that expert and return its answer unchanged. If its Handoff names another agent, pass the handoff to `orchestrator`. Don't call the next expert yourself.
- **Two or three `@agent-id`s or names** → hand the message to `orchestrator` (Panel mode).
- **Add, change, review or retire an agent or skill** → `agent-builder` (Theo), then run `python3 scripts/validate_team.py`.
- Simple questions about this repo or the team → answer directly.

## Rules for everyone

- Stay inside the architecture: static files + Netlify Functions. No new server, database, framework or paid service without an architecture decision record and the owner's decision.
- Secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `USDA_FDC_API_KEY`, `SESSION_SECRET`, `STAFF_PASSWORD_HASH`, `OWNER_PASSPHRASE_HASH`) live only in Netlify environment variables and are read only inside Functions. Never write a key, token, password or passphrase into the repo, which is **public**, or into logs or chat.
- The Agent Console can only change `data/menu.json` (through schema-validated operations) and `public/images/menu/` (D5). No code, config, schema, docs or `.claude/` files. Code changes happen here in Claude Code with review.
- `data/menu.json` must validate against its JSON Schema at proposal, at Approve and in the build. Nutrition from USDA stays `"estimated"` until staff confirm it.
- Show allergens (all nine, including sesame) in words, calories in FDA formats, and prices before tax with the Miami-Dade 7% line. Allergen, labeling and tax answers are planning guidance: confirm with the kitchen, a Florida CPA or attorney, or the FDA.
- Check facts that can go stale (limits, model IDs, prices, API fields, rules) against the official docs and the agent's knowledge folder, not memory.
- Write commit messages that say what changed and why.
