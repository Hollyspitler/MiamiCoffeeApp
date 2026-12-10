# Miami Coffee Shop Menu: the expert team

This repo builds **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co. on Netlify: a static front end plus Netlify Functions (Claude, GitHub, USDA FoodData Central, Netlify Blobs), with **no other servers** except **Supabase Auth** for sign-in and roles (D8–D10). `data/menu.json` (validated by a JSON Schema) is the single source of truth. USDA FoodData Central estimates missing nutrition, which stays marked "estimated" until a `super_admin` confirms it. Netlify Blobs holds "sold out today". Anyone can register (email + password or Continue with Google), but only a **`super_admin`** (role in `public.profiles`) can open the **Agent Console**, chat with the expert agents below, and click **Approve**, which commits an agent's proposed menu change to `main`.

## Read first

| Path | What it is |
|---|---|
| `docs/README.md` | Index, **owner decisions D1–D11**, open questions |
| `docs/01`–`05` | Menu data model (+ `docs/samples/` schema, sample menu and tests) · installability and offline · architecture · Agent Console and security · testing and accessibility |
| `docs/expert-roster.md` | **Source of truth** for the team: 21 agents with names and personalities, 46 skills, who uses which, who does what |
| `.claude/agents/<group>/<agent-id>.md` | The 21 project subagents |
| `.claude/skills/<skill-id>/SKILL.md` | The 46 project skills, preloaded into agents through each agent's `skills:` field |
| `knowledge/<agent-id>/` | Each agent's own reference notes (`docs/`, with source links) and worked examples (`examples/`). Agents read their whole folder before answering |
| `docs/agent-brains.md` | Each agent's model (opus or sonnet), why, and its personality (name, voice, working style). The validator checks it against the agent files |
| `knowledge/README.md` | Index of the knowledge folders. `cd knowledge && npm install && npm run examples` runs every worked example (34/34 Node examples passed on 2026-12-09; the Playwright suite passed earlier that day) |
| `scripts/validate_team.py` | Checks that roster, agents, skills, personalities and knowledge folders agree. Run it after any team change |
| `README.md` | The app's code layout and commands: `npm run build`, `npm run serve` (local server with fake GitHub, Claude, USDA and Supabase; local accounts `owner@local.test` super_admin and `staff@local.test` user, password `local-password-1`), `npm test`, `npm run test:e2e` |
| `docs/setup.md` | Owner's go-live steps: Supabase dashboard settings, Netlify env vars, first super_admin, token scope, spend limit, rollback |

**Code:** `data/menu.json` + schema, `data/site.json` (shop details; `null` = owner placeholder, see `docs/placeholders.md`), `public/` (customer site and `public/console/`), `src/index.html` (the build writes `public/index.html` with schema.org JSON-LD), `src/sw.js`, `netlify/functions/` (+ `_lib/`), `scripts/`, `tests/unit/` and `tests/e2e/`. After any code change run `npm test` and `npm run test:e2e`. The starter menu's items, prices and nutrition are placeholders the owner must confirm.

**Owner decisions:** **D1** Approve commits straight to `main` (which redeploys production). **D2** Netlify Free plan. **D3** fine-grained GitHub personal access token (this repo only, Contents read/write). **D4** menu app only. **D5** the console edits content only (`data/menu.json` through validated operations, `public/images/menu/`). **D6** ~~shared staff password + owner passphrase~~, superseded by D8–D10. **D7** every agent has a name and personality. **D8** Supabase Auth: email + password and Continue with Google, browser → Supabase directly. **D9** roles in `public.profiles` (`user` by default, `super_admin` set only by the owner in SQL), protected by grants, RLS and a guard trigger. **D10** publishable key only (never a Supabase secret or `service_role` key); every console Function verifies the access token and reads the role per request. **D11** (proposed) TOTP step-up to `aal2` at Approve. **D12** (proposed 2026-12-10, ADR 0012) widens D4 to the café website + Allergy Safe Mode + on-device concierge + the MenuGuard AI page + six growth agents; weather only for `specials-planner`. Don't reopen them without a decision memo.

## The team

- **Lead and meta** (`lead-and-meta`): `orchestrator` (**Naomi**), `agent-builder` (**Theo**)
- **Architecture and platform** (`architecture-and-platform`): `software-architect` (**Inés**), `netlify-engineer` (**Dario**), `security-engineer` (**Vera**)
- **Build** (`build`): `frontend-engineer` (**Leo**), `pwa-mobile-engineer` (**Kai**), `agent-console-engineer` (**Nadia**), `supabase-auth-engineer` (**Tomás**)
- **Menu data and compliance** (`menu-and-compliance`): `menu-data-nutrition` (**Rafa**), `food-labeling-compliance` (**Hollyspitler**)
- **Design** (`design`): `ui-designer-apple-liquid-glass` (**Sable**), `ux-designer-apple-hig` (**Wren**)
- **Quality** (`quality`): `qa-engineer` (**Omar**)
- **Business** (`business`): `coffee-business-advisor` (**Lucía**)
- **Customer and growth** (`growth`, MenuGuard AI, D12 proposed): `customer-concierge` (**Abdur**), `specials-planner` (**Benny**), `content-writer` (**Joaquín**), `local-seo` (**Priya**), `reviews-responder` (**Mateo**), `soldout-predictor` (**Odette**)

Every agent has a model (`docs/agent-brains.md`), a first name and a personality (a `## Your personality` section with Name, Voice and Working style). **Live console agents:** only the 9 agents with `console: true` in their frontmatter, all on `model: opus` (owner decision 2026-12-10), are listed and runnable in the Agent Console and shown on the MenuGuard page: Naomi, Rafa, Hollyspitler, Abdur, Benny, Joaquín, Priya, Mateo and Odette. The other 12 are developer agents in Claude Code only; the agents Functions refuse their names server-side. The public website concierge stays on-device and rule-based. The owner and `super_admin`s can ask for an agent by name: "ask Theo" = `@agent-builder`, "ask Inés" = `@software-architect`, "ask Dario" = `@netlify-engineer`, "ask Vera" = `@security-engineer`, "ask Leo" = `@frontend-engineer`, "ask Kai" = `@pwa-mobile-engineer`, "ask Nadia" = `@agent-console-engineer`, "ask Tomás" = `@supabase-auth-engineer`, "ask Rafa" = `@menu-data-nutrition`, "ask Hollyspitler" = `@food-labeling-compliance`, "ask Sable" = `@ui-designer-apple-liquid-glass`, "ask Wren" = `@ux-designer-apple-hig`, "ask Omar" = `@qa-engineer`, "ask Lucía" = `@coffee-business-advisor`, "ask Abdur" = `@customer-concierge`, "ask Benny" = `@specials-planner`, "ask Joaquín" = `@content-writer`, "ask Priya" = `@local-seo`, "ask Mateo" = `@reviews-responder`, "ask Odette" = `@soldout-predictor`.

## How the team works

1. **The orchestrator runs experts in parallel.** Naomi splits a request into sub-tasks and briefs every independent expert **in the same turn**, so they work at the same time. Dependent work runs in order (data → labeling review → build → test → deploy).
2. **Agents hand work to each other through the orchestrator.** Only `orchestrator` has the `Agent` tool. Every other agent has `disallowedTools: Agent`, so experts never call each other directly. Each expert ends its work with a `### Handoff` block (to, why, inputs, blocking). The orchestrator reads it and briefs the next agent with those inputs. The loop runs at most 3 rounds.
3. **Reviews are built in.** Every menu change: `menu-data-nutrition` drafts the operations and validates them, `food-labeling-compliance` reviews allergens, calorie formats, diet tags and the tax line, `coffee-business-advisor` checks prices and words. `security-engineer` (with `supabase-auth-engineer` for auth, RLS and roles) reviews anything touching Functions, secrets, sign-in, roles, headers, `netlify.toml` or the console. `qa-engineer` gives a pass or fail before anything ships.
4. **Every push to `main` deploys production.** Run the `release-checklist` skill first. Console proposals go through `proposal-review` before a `super_admin` clicks Approve.

## How to route requests (instructions for Claude in this repo)

- **A request that spans more than one area, any `@team` message, or any handoff** → delegate to `orchestrator` and pass the user's message through unchanged. For a whole session led by the orchestrator, start Claude Code with `claude --agent orchestrator`. Its `Agent(...)` list limits it to these 20 experts.
- **Starts with one `@agent-id`** (or `@agent-<id>`, or an agent's first name such as "ask Rafa") → delegate straight to that expert and return its answer unchanged. If its Handoff names another agent, pass the handoff to `orchestrator`. Don't call the next expert yourself.
- **Two or three `@agent-id`s or names** → hand the message to `orchestrator` (Panel mode).
- **Add, change, review or retire an agent or skill** → `agent-builder` (Theo), then run `python3 scripts/validate_team.py`.
- Simple questions about this repo or the team → answer directly.

## Rules for everyone

- Stay inside the architecture: static files + Netlify Functions + Supabase Auth. No new server, database, framework or paid service without an architecture decision record and the owner's decision.
- Secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `USDA_FDC_API_KEY`, `PROPOSAL_SIGNING_SECRET`) live only in Netlify environment variables and are read only inside Functions. Public config: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (safe in the browser; RLS protects the data). **Never** use, store or ask for a Supabase secret (`sb_secret_...`) or `service_role` key. Never write a key, token, password or access token into the repo, which is **public**, or into logs or chat.
- Authorization comes only from `public.profiles.role`, read per request under RLS, never from `user_metadata` or the browser. The SQL lives in `knowledge/supabase-auth-engineer/examples/profiles.sql` and the Function gate in `knowledge/supabase-auth-engineer/examples/lib/require-super-admin.mjs`.
- The Agent Console can only change `data/menu.json` (through schema-validated operations) and `public/images/menu/` (D5). No code, config, schema, docs or `.claude/` files. Code changes happen here in Claude Code with review.
- `data/menu.json` must validate against its JSON Schema at proposal, at Approve and in the build. Nutrition from USDA stays `"estimated"` until a `super_admin` confirms it.
- Customer-facing text never says "safe", "allergen-free" or "X-free" about food, and never promises anything about allergens (`FORBIDDEN_CLAIMS` in `public/js/menu-core.js`, tested). Never invent the owner's story, customers, testimonials or results.
- Show allergens (all nine, including sesame) in words, calories in FDA formats, and prices before tax with the Miami-Dade 7% line. Allergen, labeling and tax answers are planning guidance: confirm with the kitchen, a Florida CPA or attorney, or the FDA.
- Check facts that can go stale (limits, model IDs, prices, API fields, rules) against the official docs and the agent's knowledge folder, not memory.
- Write commit messages that say what changed and why.
