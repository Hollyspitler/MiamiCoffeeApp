# Expert roster: Miami Coffee Shop Menu

The team that designs, builds, tests and runs **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co. on Netlify: a static site plus Netlify Functions, `data/menu.json` validated by a JSON Schema as the single source of truth, USDA FoodData Central for nutrition estimates, Netlify Blobs for "sold out today", and an Agent Console where staff chat with the agents and only the owner approves commits to `main` (D1–D7 in [README.md](README.md)).

**14 agents** (1 orchestrator, 1 meta agent, 12 experts) and **37 shared skills**. This file is the source of truth: `scripts/validate_team.py` checks that `.claude/agents`, `.claude/skills` and `knowledge/` match it.

## 1. Roster

Every agent has a first name and a personality (D7), shown in the Agent Console. Staff and the owner can ask for an agent by name ("ask Rafa").

### Lead and meta (`lead-and-meta`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 1 | `orchestrator` | **Marisol** | Project Lead and Orchestrator | opus | Turns each request into a plan, runs independent experts in parallel, relays their handoffs, settles conflicts and hands the owner one answer or one change to approve. |
| 2 | `agent-builder` | **Theo** | Agent and Skill Builder (meta agent) | sonnet | Creates, reviews and improves the agents, skills and knowledge folders, and keeps this roster, CLAUDE.md, the validator and the Agent Console list in sync. |

### Architecture and platform (`architecture-and-platform`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 3 | `software-architect` | **Inés** | Software Architect | opus | Owns the static site + Functions design, the menu data flow (JSON → build → deploy, Blobs for sold-out), API contracts and decision records, and blocks anything that adds a server. |
| 4 | `netlify-engineer` | **Dario** | Netlify Platform Engineer | sonnet | Runs the Netlify project: netlify.toml, the validating build, Functions, Blobs stores, Image CDN, env vars on the Free plan, headers, deploys from main and rollbacks. |
| 5 | `security-engineer` | **Vera** | Security Engineer | opus | Threat-models the app and the Agent Console and reviews every change to Functions, secrets, staff and owner sign-in, CSP, the content-only allowlist and the GitHub token. |

### Build (`build`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 6 | `frontend-engineer` | **Leo** | Front-end Engineer | sonnet | Builds the customer menu in plain HTML, CSS and ES modules: item cards with sizes, prices, calories, allergens and photos, search and filters, the language switch and the sold-out badge. |
| 7 | `pwa-mobile-engineer` | **Kai** | Mobile and PWA Engineer | sonnet | Makes the menu installable and fast on iPhone and Android: manifest, icons, iOS tags, install hint, and a service worker that keeps the menu and photos working on weak café Wi-Fi. |
| 8 | `agent-console-engineer` | **Nadia** | Agent Console Engineer | sonnet | Builds /console and its Functions: agent list with personalities, streamed chat, propose_menu_change operations validated by the schema, the diff, owner Approve → commit → redeploy, and background jobs. |

### Menu data and compliance (`menu-and-compliance`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 9 | `menu-data-nutrition` | **Rafa** | Menu Data and Nutrition Expert (new) | sonnet | Owns data/menu.json and its JSON Schema, estimates nutrition from USDA FoodData Central, stores calories in FDA formats, and turns menu requests into valid, small operations. |
| 10 | `food-labeling-compliance` | **Celeste** | Food Labeling and Allergen Compliance Expert (new) | opus | Reviews allergens (nine, including sesame), cross-contact wording, diet tags, FDA menu-labeling formats for a single shop, and the Miami-Dade sales-tax line before anything reaches customers. |

### Design (`design`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 11 | `ui-designer-apple-liquid-glass` | **Sable** | UI Designer, Apple Liquid Glass style | sonnet | Designs the visual layer in Apple's Liquid Glass style translated to the web (glass bars and chips, solid item cards), with tokens, icons and fallbacks that keep text readable. |
| 12 | `ux-designer-apple-hig` | **Wren** | UX Designer, Apple HIG | sonnet | Designs flows, navigation and microcopy that feel native on iPhone: browse, search and filter, item detail with allergens, language switch, install, offline and the staff/owner console flow. |

### Quality (`quality`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 13 | `qa-engineer` | **Omar** | QA and Test Engineer | sonnet | Writes and runs schema, display, search, Function, end-to-end, accessibility and real-device tests, and gives a pass or fail before the owner approves or ships anything. |

### Business (`business`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 14 | `coffee-business-advisor` | **Lucía** | Coffee-Shop Business Advisor (carried over) | sonnet | Brings the Experts21 menu, pricing, brand and Miami customer knowledge into the app and keeps items, prices, descriptions and seasonal specials true to the business. |

Personalities (Voice and Working style) live in each agent's `## Your personality` section; the build reads them for the console.

## 2. Skills and who uses them

Each skill is a folder in `.claude/skills/<skill>/SKILL.md`, preloaded into agents through the `skills:` field of their frontmatter. "Used by" shows which agents share each skill.

### Shared core

| # | Skill | What it does | Used by |
|---|---|---|---|
| 1 | `project-docs` | **Project docs.** Find, read and cite `docs/` (D1–D7, 01–05, samples, this roster) before answering. | all agents (14) |
| 2 | `official-docs-check` | **Official docs check.** Check Netlify, Claude, GitHub, MDN, USDA, FDA/eCFR, Florida DOR, Apple, W3C docs before relying on a fact that can go stale. Adapted from Experts21 `web-verification`. | `agent-builder`, `software-architect`, `netlify-engineer`, `security-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` (11) |
| 3 | `decision-memo` | **Decision memo.** One-page memo with options, evidence, cost and risk, ending in a recommendation for the owner. Carried over from Experts21. | `orchestrator`, `software-architect`, `netlify-engineer`, `security-engineer`, `food-labeling-compliance`, `coffee-business-advisor` (6) |

### Team and agents

| # | Skill | What it does | Used by |
|---|---|---|---|
| 4 | `team-orchestration` | **Team orchestration.** Route, brief in parallel, relay handoffs (max 3 rounds), reconcile and merge. Carried over from Experts21. | `orchestrator` (1) |
| 5 | `agent-and-skill-authoring` | **Agent and skill authoring.** Write agents (frontmatter, `skills:`, `## Your personality`, Before you answer, Handoff) and skills, and keep roster, knowledge and validator in sync. Carried over from Experts21. | `orchestrator`, `agent-builder`, `agent-console-engineer` (3) |
| 6 | `release-checklist` | **Release checklist.** Pre-push checks (menu valid, tests, axe, security and labeling review, cache bump), post-deploy smoke test, rollback. | `orchestrator`, `netlify-engineer`, `security-engineer`, `qa-engineer` (4) |

### Architecture and platform

| # | Skill | What it does | Used by |
|---|---|---|---|
| 7 | `architecture-records` | **Architecture decision records.** Record decisions in `docs/decisions/` (D1–D7 become 0001–0007) and check work against them. | `software-architect`, `netlify-engineer`, `security-engineer`, `agent-console-engineer` (4) |
| 8 | `netlify-functions` | **Netlify Functions.** Modern handlers, streaming, background jobs, code-based rate limits, 60 s / 15 min / 6 MB limits. | `software-architect`, `netlify-engineer`, `security-engineer`, `agent-console-engineer`, `menu-data-nutrition` (5) |
| 9 | `netlify-config-and-deploys` | **Netlify config and deploys.** `netlify.toml`, the validating build, headers, env vars on Free, Image CDN rewrite, deploys and rollbacks. | `software-architect`, `netlify-engineer`, `security-engineer` (3) |
| 10 | `netlify-blobs-availability` | **Blobs and "sold out today".** Availability store keyed by shop day, strong consistency, staff-only writes, merge over `menu.json`; `jobs` and `fdc` stores. | `software-architect`, `netlify-engineer`, `frontend-engineer`, `agent-console-engineer`, `qa-engineer` (5) |
| 11 | `usage-and-cost-control` | **Usage and cost control.** Keep Claude spend, USDA calls and Netlify Free usage capped and visible. | `orchestrator`, `netlify-engineer`, `agent-console-engineer`, `menu-data-nutrition` (4) |

### Front end and PWA

| # | Skill | What it does | Used by |
|---|---|---|---|
| 12 | `vanilla-web-frontend` | **Plain-web front end.** Semantic HTML, modern CSS, ES modules, safe rendering, item card structure. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `ui-designer-apple-liquid-glass` (4) |
| 13 | `pwa-install` | **PWA manifest and install.** Manifest, icons, iOS tags, Android install button, iOS Share-menu hint. | `pwa-mobile-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` (4) |
| 14 | `service-worker-caching` | **Service worker caching.** Shell cache-first, menu stale-while-revalidate, photos bounded, availability network-first, staff routes never cached, versioned cache. | `netlify-engineer`, `frontend-engineer`, `pwa-mobile-engineer`, `qa-engineer` (4) |
| 15 | `streaming-ui` | **Streaming chat UI.** SSE reading, safe rendering, proposal card with item-level diff, job progress, polite announcements. | `frontend-engineer`, `agent-console-engineer`, `ux-designer-apple-hig` (3) |
| 16 | `menu-search-and-filters` | **Menu search and filters.** Filter chips and sliders plus a deterministic EN/ES parser, any-size semantics, accessible results. | `frontend-engineer`, `menu-data-nutrition`, `ux-designer-apple-hig`, `qa-engineer` (4) |

### Menu data, nutrition and labeling

| # | Skill | What it does | Used by |
|---|---|---|---|
| 17 | `menu-schema-and-validation` | **Menu schema and validation.** `data/menu.json` + JSON Schema 2020-12 (Ajv) + semantic checks, validated at proposal, Approve and build. | `software-architect`, `frontend-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `qa-engineer`, `coffee-business-advisor` (7) |
| 18 | `usda-fooddata-central` | **USDA FoodData Central.** FDC API, key in a Function only, nutrient ids, 1,000/hour limit, Blobs cache, CC0 credit, estimates as proposals. | `netlify-engineer`, `menu-data-nutrition`, `qa-engineer` (3) |
| 19 | `fda-calorie-format` | **FDA calorie format.** 21 CFR 101.11 followed voluntarily: rounding, "150/210 Cal", "60-120 Cal", statements, "est." markers. | `frontend-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `ux-designer-apple-hig`, `qa-engineer`, `coffee-business-advisor` (6) |
| 20 | `allergen-and-cross-contact` | **Allergens and cross-contact.** Nine major allergens incl. sesame, "Contains" in words, truthful "May contain", option allergens, notice wording, FALCPA for packaged items. | `frontend-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `ux-designer-apple-hig`, `qa-engineer`, `coffee-business-advisor` (6) |
| 21 | `price-and-tax-display` | **Price and tax display.** Whole cents, `Intl.NumberFormat`, prices before tax, "7% in Miami-Dade" line, resort-tax and §212.07 caveats. | `frontend-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `qa-engineer`, `coffee-business-advisor` (5) |

### Agent Console and security

| # | Skill | What it does | Used by |
|---|---|---|---|
| 22 | `claude-messages-api` | **Claude Messages API.** SDK call from a Function, model mapping, system prompt, streaming events, `propose_menu_change` tool. | `agent-builder`, `security-engineer`, `agent-console-engineer` (3) |
| 23 | `github-commit-api` | **GitHub commit API.** Fine-grained token; one atomic commit (menu JSON + base64 photo blobs) via blobs → trees → commits → refs; 409 if `main` moved. | `netlify-engineer`, `security-engineer`, `agent-console-engineer` (3) |
| 24 | `proposal-review` | **Proposal review.** Allowlist (D5), schema, item-level diff, labeling, brand, security and signature checks before Approve. | `orchestrator`, `software-architect`, `security-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `qa-engineer`, `coffee-business-advisor` (8) |
| 25 | `llm-threat-modeling` | **LLM threat modeling.** OWASP LLM Top 10 applied to the console; owner approval on every menu change. | `agent-builder`, `software-architect`, `security-engineer`, `agent-console-engineer` (4) |
| 26 | `secrets-and-sessions` | **Secrets and sessions.** Env-var secrets, scrypt hashes for staff password and owner passphrase, signed `__Host-` cookies, Origin checks, step-up, proposal HMAC, CSP. | `netlify-engineer`, `security-engineer`, `agent-console-engineer` (3) |

### Design and accessibility

| # | Skill | What it does | Used by |
|---|---|---|---|
| 27 | `apple-liquid-glass-visual` | **Liquid Glass visual design.** Glass for floating controls, solid content, CSS recipe with reduced-transparency and contrast fallbacks. | `ui-designer-apple-liquid-glass` (1) |
| 28 | `apple-hig-ux` | **Apple HIG UX.** Tab bar (Menu, Search, Info), item sheet, 44 pt targets, safe areas, flows and microcopy. | `pwa-mobile-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` (3) |
| 29 | `design-tokens` | **Design tokens.** Colour, type, spacing, radius, blur and motion as CSS variables with light and dark values, contrast recorded. | `frontend-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` (3) |
| 30 | `accessibility-wcag22` | **Accessibility (WCAG 2.2 AA).** Item cards, allergens in words, EN/ES alt text, contrast, text size, `lang`, targets, filters, live regions. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `food-labeling-compliance`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` (7) |

### Testing

| # | Skill | What it does | Used by |
|---|---|---|---|
| 31 | `test-automation` | **Test automation.** Schema negatives, display, search, Functions with mocks, Playwright phone e2e with offline, axe. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `qa-engineer` (5) |
| 32 | `real-device-testing` | **Real-device testing.** Install, offline, update prompt, staff sign-in, VoiceOver and TalkBack on real phones. | `pwa-mobile-engineer`, `ux-designer-apple-hig`, `qa-engineer` (3) |

### Coffee business (carried over)

| # | Skill | What it does | Used by |
|---|---|---|---|
| 33 | `menu-content` | **Menu content.** Items, EN/ES names and descriptions, sizes, prices, tags, options, photos and alt text in `data/menu.json`. | `frontend-engineer`, `menu-data-nutrition`, `qa-engineer`, `coffee-business-advisor` (4) |
| 34 | `brand-messaging` | **Brand messaging.** "Specialty coffee with Miami soul" voice in EN and ES; plain and exact for allergen, calorie and tax text. Carried over from Experts21. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `coffee-business-advisor` (3) |
| 35 | `customer-segmentation` | **Miami customer segments.** Experts21 segments plus customers with allergies, used to shape content, filters and flows. Carried over from Experts21. | `ux-designer-apple-hig`, `coffee-business-advisor` (2) |
| 36 | `bilingual-localization` | **Bilingual localization.** Natural Miami English and Spanish, exact allergen words, `lang` set right. Carried over from Experts21. | `frontend-engineer`, `food-labeling-compliance`, `ux-designer-apple-hig`, `coffee-business-advisor` (4) |
| 37 | `seasonal-menu-planning` | **Seasonal menu planning.** Seasonal and limited-time items with `availability.seasonal` windows and tags, planned around Miami's calendar. Adapted from Experts21. | `menu-data-nutrition`, `coffee-business-advisor` (2) |

## 3. Skills by agent

| Agent | Name | Skills (`skills:` field) |
|---|---|---|
| `orchestrator` | Marisol | `project-docs`, `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `release-checklist`, `usage-and-cost-control`, `proposal-review` |
| `agent-builder` | Theo | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `claude-messages-api`, `llm-threat-modeling` |
| `software-architect` | Inés | `project-docs`, `official-docs-check`, `decision-memo`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `netlify-blobs-availability`, `menu-schema-and-validation`, `proposal-review`, `llm-threat-modeling` |
| `netlify-engineer` | Dario | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `netlify-blobs-availability`, `usage-and-cost-control`, `service-worker-caching`, `usda-fooddata-central`, `github-commit-api`, `secrets-and-sessions` |
| `security-engineer` | Vera | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions` |
| `frontend-engineer` | Leo | `project-docs`, `vanilla-web-frontend`, `service-worker-caching`, `streaming-ui`, `menu-search-and-filters`, `netlify-blobs-availability`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `design-tokens`, `accessibility-wcag22`, `test-automation`, `menu-content`, `bilingual-localization` |
| `pwa-mobile-engineer` | Kai | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `service-worker-caching`, `apple-hig-ux`, `accessibility-wcag22`, `test-automation`, `real-device-testing` |
| `agent-console-engineer` | Nadia | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `architecture-records`, `netlify-functions`, `netlify-blobs-availability`, `usage-and-cost-control`, `vanilla-web-frontend`, `streaming-ui`, `menu-schema-and-validation`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions`, `accessibility-wcag22`, `test-automation` |
| `menu-data-nutrition` | Rafa | `project-docs`, `official-docs-check`, `netlify-functions`, `usage-and-cost-control`, `menu-schema-and-validation`, `usda-fooddata-central`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `menu-search-and-filters`, `proposal-review`, `test-automation`, `menu-content`, `seasonal-menu-planning` |
| `food-labeling-compliance` | Celeste | `project-docs`, `official-docs-check`, `decision-memo`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `accessibility-wcag22`, `bilingual-localization` |
| `ui-designer-apple-liquid-glass` | Sable | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `apple-liquid-glass-visual`, `apple-hig-ux`, `design-tokens`, `accessibility-wcag22`, `brand-messaging` |
| `ux-designer-apple-hig` | Wren | `project-docs`, `official-docs-check`, `pwa-install`, `streaming-ui`, `menu-search-and-filters`, `fda-calorie-format`, `allergen-and-cross-contact`, `apple-hig-ux`, `design-tokens`, `accessibility-wcag22`, `real-device-testing`, `brand-messaging`, `customer-segmentation`, `bilingual-localization` |
| `qa-engineer` | Omar | `project-docs`, `official-docs-check`, `release-checklist`, `pwa-install`, `service-worker-caching`, `netlify-blobs-availability`, `menu-search-and-filters`, `menu-schema-and-validation`, `usda-fooddata-central`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `accessibility-wcag22`, `test-automation`, `real-device-testing`, `menu-content` |
| `coffee-business-advisor` | Lucía | `project-docs`, `decision-memo`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `menu-content`, `brand-messaging`, `customer-segmentation`, `bilingual-localization`, `seasonal-menu-planning` |

## 4. Who does what

| Task | Lead | Reviewers / helpers |
|---|---|---|
| Plan and route any request | `orchestrator` | agent-builder (when a new agent or skill is needed) |
| Architecture, data flow and decisions | `software-architect` | `netlify-engineer`, `security-engineer`, `agent-console-engineer`, `menu-data-nutrition` |
| Menu data, schema and nutrition estimates | `menu-data-nutrition` | `coffee-business-advisor`, `food-labeling-compliance`, `qa-engineer` |
| Allergens, calorie formats, diet tags, tax line | `food-labeling-compliance` | `menu-data-nutrition`, `coffee-business-advisor`, `ux-designer-apple-hig` |
| Menu items, prices, brand content, seasonal specials | `coffee-business-advisor` | `menu-data-nutrition`, `food-labeling-compliance`, `ux-designer-apple-hig` |
| UX flows, navigation, copy | `ux-designer-apple-hig` | `coffee-business-advisor`, `food-labeling-compliance`, `ui-designer-apple-liquid-glass` |
| Visual design, tokens, icons | `ui-designer-apple-liquid-glass` | `ux-designer-apple-hig`, `frontend-engineer` |
| Customer pages, search and filters | `frontend-engineer` | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `menu-data-nutrition`, `qa-engineer` |
| Install and offline | `pwa-mobile-engineer` | `netlify-engineer`, `qa-engineer` |
| "Sold out today" (Blobs) | `netlify-engineer` | `frontend-engineer`, `agent-console-engineer`, `security-engineer` |
| USDA nutrition-estimate Function | `menu-data-nutrition` | `netlify-engineer`, `security-engineer`, `qa-engineer` |
| Agent Console (list, chat, propose, approve, jobs) | `agent-console-engineer` | `security-engineer`, `menu-data-nutrition`, `agent-builder`, `netlify-engineer` |
| Security review and secrets | `security-engineer` | `netlify-engineer`, `agent-console-engineer` |
| Testing and accessibility checks | `qa-engineer` | `frontend-engineer`, `pwa-mobile-engineer`, `ux-designer-apple-hig`, `food-labeling-compliance` |
| Deploy, env vars, rollback | `netlify-engineer` | `security-engineer`, `qa-engineer` |
| Reviewing a console proposal before the owner clicks Approve | `orchestrator` | `food-labeling-compliance`, `menu-data-nutrition`, `security-engineer`, `qa-engineer`, `coffee-business-advisor` |
| Improving the agents over time | `agent-builder` | `orchestrator` |

## 5. Notes

- **Only the orchestrator spawns agents** (it has the Agent tool). Every other agent has `disallowedTools: Agent` and ends its work with a `### Handoff` block that the orchestrator relays.
- **Knowledge:** every agent reads its whole `knowledge/<agent-id>/` folder (README, `docs/` notes from official sources with links, `examples/` with 2–3 worked examples) before answering and prefers it over memory. Run `cd knowledge && npm install && npm run examples` to check every example.
- **Reviewers that don't edit:** `security-engineer` and `food-labeling-compliance` review and report; the owner of the file makes the fix.
- **Menu changes** from the console are `propose_menu_change` operations, validated against the schema at proposal, at Approve and at build. Only the owner approves (D6).
- **Planning guidance only:** allergen, labeling and tax answers are not legal or tax advice. Confirm with the kitchen, the roaster, a Florida CPA or attorney, or the FDA.
- **Carried over from Experts21:** `coffee-business-advisor` and the skills `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `brand-messaging`, `customer-segmentation`, `bilingual-localization`, adapted `official-docs-check` and `seasonal-menu-planning`.
- **To change the team**, ask `agent-builder` (Theo); it follows `agent-and-skill-authoring` and runs `python3 scripts/validate_team.py`.
