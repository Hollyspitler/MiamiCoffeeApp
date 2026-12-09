# Expert roster: Miami Coffee Co. app team

> **Needs updating (2026-12-09):** this roster was built for the earlier weather drink-pick scope. Decision D4 made this a menu-only app, so `open-meteo-integration` should be replaced by a menu-data and nutrition expert, a food-labelling/allergen compliance role added, and every agent given a name and personality (D7). See "Next" in [README.md](README.md).

The experts (agents) needed to design, build, test and deploy the Miami Coffee Co. PWA and to run its Agent Console. The architecture is fixed: **a static front end on Netlify, Netlify Functions for the Claude and GitHub calls (and the weather call), and no other servers** (see [03-architecture.md](03-architecture.md)).

**How to read this file**

1. **Expert roster:** 13 agents in 6 groups. Each has an ID (the agent's `name`), a role, a persona where one is set, and a one-line job description.
2. **Skills and the agents that use them:** 32 skills, each defined once and shared by every agent that needs it.
3. **Skills by agent:** the same mapping turned around, for building one agent at a time.
4. **Who does what:** the lead and supporting agents for each stage, from design to running the Agent Console.
5. **Notes for building the agents.**

Skills marked *Carried over from Experts21* come from the earlier business expert team ([Hollyspitler/Experts21](https://github.com/Hollyspitler/Experts21)) so both teams work the same way.

## 1. Expert roster

### Lead and meta

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 1 | `orchestrator` | Project Lead and Orchestrator | — | Turns each request into a plan, routes the work to the right experts in the right order, settles conflicts between them, and hands the owner one clear answer or one change to approve. |
| 2 | `agent-builder` | Agent and Skill Builder (meta agent) | — | Creates, reviews and improves the agents in `.claude/agents/` and the skills in `.claude/skills/`, and keeps this roster, the Agent Console list and the docs in sync. |

### Architecture and platform

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 3 | `software-architect` | Software Architect | — | Owns the static-site + Netlify Functions design, the folder layout, the API contracts between pages and Functions, and the decision records, and blocks anything that adds a server. |
| 4 | `netlify-engineer` | Netlify Platform Engineer | — | Sets up and runs the Netlify project: `netlify.toml`, build, Functions, environment variables and contexts, headers, continuous deployment from `main`, rollbacks and usage limits. |
| 5 | `security-engineer` | Security Engineer | — | Threat-models the app and the Agent Console, owns secrets, owner sign-in, CSP, the editable-file allowlist and the GitHub token scope, and reviews every change that touches them. |

### Build

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 6 | `frontend-engineer` | Front-end Engineer (added) | — | Builds the customer pages in plain HTML, CSS and ES modules (drink pick, menu, hours badge, visit) from the designers' specs, bilingual-ready and accessible. |
| 7 | `pwa-mobile-engineer` | Mobile and PWA Engineer | — | Makes the app installable and fast on iPhone and Android: manifest, icons, iOS tags, install hint, service worker caching and offline behaviour. |
| 8 | `open-meteo-integration` | Open-Meteo API Integration Expert | — | Builds `/api/weather`: the Open-Meteo request, caching, timeouts and fallbacks, licence and quota compliance, and the tested `pickDrink` rules that turn Miami weather into an iced or hot pick. |
| 9 | `agent-console-engineer` | Agent Console Engineer | — | Builds `/console` and its Functions: agent list, streamed chat through the Claude API, the `propose_change` tool, signed proposals, the diff view, and Approve → GitHub commit → redeploy. |

### Design

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 10 | `ui-designer-apple-liquid-glass` | UI Designer, Apple Liquid Glass style | Sable | Designs the visual layer in Apple's Liquid Glass style (translucent layered materials, depth, soft light, rounded shapes) translated to the web, with design tokens, icons and solid fallbacks that keep text readable. |
| 11 | `ux-designer-apple-hig` | UX Designer, Apple HIG | Wren | Designs flows, navigation, layout and microcopy that follow Apple's Human Interface Guidelines and feel native on iPhone, from first visit to install to the owner's approve flow, with accessibility built in. |

### Quality

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 12 | `qa-engineer` | QA and Test Engineer | — | Writes and runs unit, Function, end-to-end, accessibility and real-device install tests, and gives a pass or fail on every change before the owner approves or ships it. |

### Business

| # | Agent ID | Role | Persona | Job description |
|---|---|---|---|---|
| 13 | `coffee-business-advisor` | Coffee-Shop Business Advisor (carried over) | — | Knows the Miami Coffee Co. menu, brand ("specialty coffee with Miami soul") and Miami customers from the earlier Experts21 team, and keeps the app's content, drink picks and copy true to the business. |

**Required roles:** all twelve you asked for are here. **Added:** `frontend-engineer`, because someone has to build the customer pages from Sable's and Wren's designs while the PWA expert focuses on install and offline. Accessibility is shared by Wren, Sable, the engineers and QA, rather than given to a separate agent.

## 2. Skills and the agents that use them

### Shared core

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 1 | `project-docs` | Project docs | Find, read and cite `docs/` (01–05, this roster) before answering, and say which doc a decision comes from. | All 13 agents |
| 2 | `official-docs-check` | Official docs check | Check the current official docs (Netlify, Claude API, GitHub REST, MDN, Open-Meteo, Apple HIG, W3C) before relying on a limit, header, model ID or API shape, and update the docs when something changed. Adapted from Experts21 `web-verification`. | `software-architect`, `netlify-engineer`, `security-engineer`, `pwa-mobile-engineer`, `open-meteo-integration`, `agent-console-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer`, `agent-builder` |
| 3 | `decision-memo` | Decision memo | Write a one-page memo with options, evidence, cost and risk, ending in a clear recommendation for the owner. Carried over from Experts21. | `orchestrator`, `software-architect`, `security-engineer`, `netlify-engineer`, `coffee-business-advisor` |

### Team and agents

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 4 | `team-orchestration` | Team orchestration | Route a request to the right experts, brief them, run independent work in parallel, reconcile conflicts and merge the results. Carried over from Experts21. | `orchestrator` |
| 5 | `agent-and-skill-authoring` | Agent and skill authoring | Write and test `.claude/agents/*.md` (YAML frontmatter `name`, `description`, `model`, `tools`, body = system prompt) and `.claude/skills/*/SKILL.md`, keeping roster and console in sync. Carried over from Experts21. | `agent-builder`, `orchestrator`, `agent-console-engineer` |
| 6 | `release-checklist` | Release checklist | Run the pre-merge and pre-deploy checklist (tests green, accessibility pass, security review where needed, cache version bumped) and know how to roll back. | `orchestrator`, `qa-engineer`, `netlify-engineer`, `security-engineer` |

### Architecture and platform

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 7 | `architecture-records` | Architecture decision records | Record each design decision (context, options, choice, consequences) in `docs/decisions/` and check new work against them. | `software-architect`, `netlify-engineer`, `security-engineer`, `agent-console-engineer` |
| 8 | `netlify-functions` | Netlify Functions | Write modern Functions (`export default async (req, context)`, `config.path`, `method`), stream responses, and design within the 60 s run-time and 6 MB payload limits. | `netlify-engineer`, `software-architect`, `agent-console-engineer`, `open-meteo-integration`, `security-engineer` |
| 9 | `netlify-config-and-deploys` | Netlify config and deploys | Own `netlify.toml`, build command, publish and functions directories, headers, env variable scopes and deploy contexts, continuous deployment from `main`, build hooks and rollbacks. | `netlify-engineer`, `software-architect`, `security-engineer` |
| 10 | `usage-and-cost-control` | Usage and cost control | Keep Claude spend, Open-Meteo calls and Netlify usage inside limits with caps, caching and alerts. | `netlify-engineer`, `agent-console-engineer`, `open-meteo-integration`, `orchestrator` |

### Front end and PWA

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 11 | `vanilla-web-frontend` | Plain-web front end | Build with semantic HTML, modern CSS and ES modules, no framework, small enough for agents to edit safely. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `ui-designer-apple-liquid-glass` |
| 12 | `pwa-install` | PWA manifest and install | Write the manifest (name, 192/512 and maskable icons, `start_url`, `display`), iOS tags and touch icon, the Android install button and the iOS Share-menu hint. | `pwa-mobile-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` |
| 13 | `service-worker-caching` | Service worker caching | Pre-cache the app shell, pick cache-first / stale-while-revalidate / network-first per route, never cache owner APIs, and bump the cache version every deploy. | `pwa-mobile-engineer`, `frontend-engineer`, `netlify-engineer`, `qa-engineer` |
| 14 | `streaming-ui` | Streaming chat UI | Read server-sent events in the browser, render text safely as it arrives, handle errors and time-outs, and announce updates politely to screen readers. | `agent-console-engineer`, `frontend-engineer`, `ux-designer-apple-hig` |

### Weather and drink pick

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 15 | `open-meteo-api` | Open-Meteo API | Build and cache the forecast request (current + daily, `America/New_York`, °F), handle errors and time-outs, follow the licence (commercial key) and quotas, and credit the data. | `open-meteo-integration`, `netlify-engineer`, `qa-engineer` |
| 16 | `drink-pick-rules` | Drink pick rules | Maintain and test `pickDrink`: feels-like thresholds, rain and storm codes, time of day, menu-tagged iced/hot items, alternative and plain-language reason. | `open-meteo-integration`, `coffee-business-advisor`, `qa-engineer`, `ux-designer-apple-hig` |

### Agent Console and security

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 17 | `claude-messages-api` | Claude Messages API | Call `POST /v1/messages` through the SDK from a Function: pick the model ID, system prompt, `max_tokens`, streaming events, tool use and stop reasons. | `agent-console-engineer`, `agent-builder`, `security-engineer` |
| 18 | `github-commit-api` | GitHub commit API | Use a fine-grained token (one repo, Contents read/write) to read files and make one atomic commit with the git trees → commit → ref steps, failing safely if `main` moved. | `agent-console-engineer`, `security-engineer`, `netlify-engineer` |
| 19 | `proposal-review` | Proposal review | Check an agent's proposed change: allowlisted paths, size limits, readable diff, brand and accessibility fit, signature valid, before the owner clicks Approve. | `agent-console-engineer`, `security-engineer`, `qa-engineer`, `orchestrator`, `software-architect`, `coffee-business-advisor` |
| 20 | `llm-threat-modeling` | LLM threat modeling | Apply the OWASP LLM Top 10 (prompt injection, excessive agency, output handling) to agents that can propose code, and keep a human approval on every action. | `security-engineer`, `agent-console-engineer`, `agent-builder`, `software-architect` |
| 21 | `secrets-and-sessions` | Secrets and sessions | Keep secrets in Netlify env vars (Functions scope, marked secret, Production only for the GitHub token), hash the owner passphrase, sign `HttpOnly` `SameSite=Strict` cookies, check `Origin`, set CSP. | `security-engineer`, `netlify-engineer`, `agent-console-engineer` |

### Design and accessibility

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 22 | `apple-liquid-glass-visual` | Liquid Glass visual design | Translate Apple's Liquid Glass look (translucent layers, blur, light, depth) to CSS with `backdrop-filter`, and fall back to solid surfaces for `prefers-reduced-transparency`, low contrast or weak devices. | `ui-designer-apple-liquid-glass` |
| 23 | `apple-hig-ux` | Apple HIG UX | Apply Apple's Human Interface Guidelines to the web app: tab bar navigation, clear hierarchy, 44 pt touch targets, safe areas, familiar iOS patterns, plain microcopy. | `ux-designer-apple-hig`, `ui-designer-apple-liquid-glass`, `pwa-mobile-engineer` |
| 24 | `design-tokens` | Design tokens | Keep colour, type, spacing, radius, blur and motion as named CSS variables with light and dark values, checked for contrast. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `frontend-engineer` |
| 25 | `accessibility-wcag22` | Accessibility (WCAG 2.2 AA) | Design, build and check to WCAG 2.2 AA: contrast, focus visible and not hidden, target size, labels, live regions, reflow, reduced motion, not colour alone. | `ux-designer-apple-hig`, `ui-designer-apple-liquid-glass`, `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `qa-engineer` |

### Testing

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 26 | `test-automation` | Test automation | Write Vitest unit and Function tests with mocked `fetch`, Playwright end-to-end tests on mobile viewports against `netlify dev`, and axe checks in CI. | `qa-engineer`, `frontend-engineer`, `agent-console-engineer`, `open-meteo-integration`, `pwa-mobile-engineer` |
| 27 | `real-device-testing` | Real-device testing | Install and test on a real iPhone and Android phone: icon, name, standalone launch, offline, sign-in inside the installed app, VoiceOver and TalkBack. | `qa-engineer`, `pwa-mobile-engineer`, `ux-designer-apple-hig` |

### Coffee business (carried over)

| # | Skill ID | Skill | What it covers | Used by |
|---|---|---|---|---|
| 28 | `menu-and-hours-content` | Menu and hours content | Own the `menu.json` / `hours.json` schema and content: items, prices, iced/hot and dietary tags, hours and holiday changes. | `coffee-business-advisor`, `frontend-engineer`, `open-meteo-integration`, `qa-engineer` |
| 29 | `brand-messaging` | Brand messaging | Keep every word and visual on-brand for "specialty coffee with Miami soul": tone of voice, taglines, drink-pick lines. Carried over from Experts21. | `coffee-business-advisor`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` |
| 30 | `customer-segmentation` | Miami customer segments | Use the Experts21 segments (young professionals, remote workers, enthusiasts, Latin coffee traditionalists, tourists, students, wellness) to shape content and flows. Carried over from Experts21. | `coffee-business-advisor`, `ux-designer-apple-hig` |
| 31 | `bilingual-localization` | Bilingual localization | Write and check English and Spanish text that sounds natural in Miami, with `lang` set correctly. Carried over from Experts21. | `coffee-business-advisor`, `ux-designer-apple-hig`, `frontend-engineer` |
| 32 | `seasonality-planning` | Seasonality planning | Plan seasonal menu items and drink-pick tweaks for Miami's peak season, summer heat and hurricane season. Carried over from Experts21. | `coffee-business-advisor`, `open-meteo-integration` |

### Most shared skills

| Skill | Agents |
|---|---|
| `project-docs` | 13 |
| `official-docs-check` | 10 |
| `accessibility-wcag22` | 6 |
| `proposal-review` | 6 |
| `decision-memo` | 5 |
| `netlify-functions` | 5 |
| `test-automation` | 5 |
| `architecture-records` | 4 |

## 3. Skills by agent

| Agent | Persona | Skills |
|---|---|---|
| `orchestrator` | — | `project-docs`, `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `release-checklist`, `usage-and-cost-control`, `proposal-review` |
| `agent-builder` | — | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `claude-messages-api`, `llm-threat-modeling` |
| `software-architect` | — | `project-docs`, `official-docs-check`, `decision-memo`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `proposal-review`, `llm-threat-modeling` |
| `netlify-engineer` | — | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `usage-and-cost-control`, `service-worker-caching`, `open-meteo-api`, `github-commit-api`, `secrets-and-sessions` |
| `security-engineer` | — | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions` |
| `frontend-engineer` | — | `project-docs`, `vanilla-web-frontend`, `service-worker-caching`, `streaming-ui`, `design-tokens`, `accessibility-wcag22`, `test-automation`, `menu-and-hours-content`, `bilingual-localization` |
| `pwa-mobile-engineer` | — | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `service-worker-caching`, `apple-hig-ux`, `accessibility-wcag22`, `test-automation`, `real-device-testing` |
| `open-meteo-integration` | — | `project-docs`, `official-docs-check`, `netlify-functions`, `usage-and-cost-control`, `open-meteo-api`, `drink-pick-rules`, `test-automation`, `menu-and-hours-content`, `seasonality-planning` |
| `agent-console-engineer` | — | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `architecture-records`, `netlify-functions`, `usage-and-cost-control`, `vanilla-web-frontend`, `streaming-ui`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions`, `accessibility-wcag22`, `test-automation` |
| `ui-designer-apple-liquid-glass` | Sable | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `apple-liquid-glass-visual`, `apple-hig-ux`, `design-tokens`, `accessibility-wcag22`, `brand-messaging` |
| `ux-designer-apple-hig` | Wren | `project-docs`, `official-docs-check`, `pwa-install`, `streaming-ui`, `drink-pick-rules`, `apple-hig-ux`, `design-tokens`, `accessibility-wcag22`, `real-device-testing`, `brand-messaging`, `customer-segmentation`, `bilingual-localization` |
| `qa-engineer` | — | `project-docs`, `official-docs-check`, `release-checklist`, `pwa-install`, `service-worker-caching`, `open-meteo-api`, `drink-pick-rules`, `proposal-review`, `accessibility-wcag22`, `test-automation`, `real-device-testing`, `menu-and-hours-content` |
| `coffee-business-advisor` | — | `project-docs`, `decision-memo`, `drink-pick-rules`, `proposal-review`, `menu-and-hours-content`, `brand-messaging`, `customer-segmentation`, `bilingual-localization`, `seasonality-planning` |

## 4. Who does what

| Stage | Lead | Supporting |
|---|---|---|
| Plan and route any request | `orchestrator` | agent-builder (when a new agent or skill is needed) |
| Architecture and decisions | `software-architect` | netlify-engineer, security-engineer, agent-console-engineer |
| UX flows, navigation, copy | `ux-designer-apple-hig` (Wren) | coffee-business-advisor, ui-designer-apple-liquid-glass, pwa-mobile-engineer |
| Visual design, tokens, icons | `ui-designer-apple-liquid-glass` (Sable) | ux-designer-apple-hig, frontend-engineer |
| Menu, hours, brand content | `coffee-business-advisor` | frontend-engineer, ux-designer-apple-hig |
| Customer pages | `frontend-engineer` | ui-designer-apple-liquid-glass, ux-designer-apple-hig, qa-engineer |
| Install and offline | `pwa-mobile-engineer` | netlify-engineer, qa-engineer |
| Weather and drink pick | `open-meteo-integration` | coffee-business-advisor, qa-engineer |
| Agent Console (list, chat, propose, approve) | `agent-console-engineer` | security-engineer, agent-builder, netlify-engineer |
| Security review and secrets | `security-engineer` | netlify-engineer, agent-console-engineer |
| Testing and accessibility checks | `qa-engineer` | frontend-engineer, pwa-mobile-engineer, ux-designer-apple-hig |
| Deploy, env vars, rollback | `netlify-engineer` | security-engineer, qa-engineer |
| Running the console day to day: reviewing proposals before you click Approve | `orchestrator` | security-engineer, qa-engineer, coffee-business-advisor |
| Improving the agents over time | `agent-builder` | orchestrator |

## 5. Notes for building the agents

- **Files:** each agent goes in `.claude/agents/<group>/<agent-id>.md` (group folders: `lead-and-meta`, `architecture-and-platform`, `build`, `design`, `quality`, `business`), each skill in `.claude/skills/<skill-id>/SKILL.md`. The Agent Console lists agents by their `name`, so subfolders are fine (see [04-agent-console-and-security.md](04-agent-console-and-security.md)).
- **Models:** a suggested start is `opus` for `orchestrator`, `software-architect` and `security-engineer` (judgement-heavy, and they review others' work); `sonnet` for the builders, designers, QA and the business advisor; `haiku` for quick lookups if a cheaper helper is added later. Recheck model IDs and prices in the Claude docs before building.
- **Personas:** Sable (`ui-designer-apple-liquid-glass`) is calm, precise and visual. She talks in materials, light, depth and spacing, shows tokens and CSS, and always gives a solid fallback when glass would hurt readability. Wren (`ux-designer-apple-hig`) is warm, plain-spoken and user-first. She thinks in tasks and flows, cites the HIG and WCAG, writes short microcopy, and pushes back on anything that adds a step for a customer in a hurry.
- **Carried over from Experts21:** `coffee-business-advisor` condenses the earlier `menu-developer`, `brand-strategist`, `customer-insights` and `coffee-director` knowledge for this app. Copy the relevant research (customer segments, positioning, menu direction) into `knowledge/coffee-business-advisor/` here, or link to Experts21 by path. The skills `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `brand-messaging`, `customer-segmentation`, `bilingual-localization` and `seasonality-planning` can be copied from Experts21 and edited for this project. `official-docs-check` is an adapted version of `web-verification`.
- **The name is a working title:** in Experts21 the shop's name was still an open decision for `brand-strategist`. Confirm "Miami Coffee Co." before the brand goes into the app.
- **Agent Console permissions:** every agent can chat in the console, but proposals are limited by the server-side allowlist in doc 04 (content, HTML, CSS and docs only, with no JavaScript, Functions, config or `.claude/` files). Agents that need to change code do it in Claude Code with a human reviewing, not through the console.
- **Tools:** reviewers (`security-engineer`, `qa-engineer` when reviewing) start with read-only tools (`Read, Grep, Glob`). Builders get `Write, Edit, Bash`. Agents using `official-docs-check` get `WebSearch, WebFetch`.
- **Start small if needed:** `orchestrator`, `software-architect`, `netlify-engineer`, `security-engineer`, `frontend-engineer`, `open-meteo-integration` and `qa-engineer` can ship the customer app. Add `agent-console-engineer` and `agent-builder` before the console, and the designers whenever the look and flows get serious attention.
- Keep this file as the single source of truth. `agent-builder` updates it first, then the agent and skill files.
