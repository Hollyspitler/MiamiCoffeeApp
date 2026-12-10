# Expert roster: Miami Coffee Shop Menu

The team that designs, builds, tests and runs **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co. on Netlify: a static site plus Netlify Functions, `data/menu.json` validated by a JSON Schema as the single source of truth, USDA FoodData Central for nutrition estimates, Netlify Blobs for "sold out today", and an Agent Console where only signed-in `super_admin` users (Supabase Auth: email + password or Continue with Google) chat with the agents and approve commits to `main` (D1–D11 in [README.md](README.md); D6 is superseded by D8–D10, D11 is proposed).

**21 agents** (1 orchestrator, 1 meta agent, 19 experts) and **46 shared skills**. This file is the source of truth: `scripts/validate_team.py` checks that `.claude/agents`, `.claude/skills` and `knowledge/` match it.

## 1. Roster

Every agent has a first name and a personality (D7). The 9 live console agents (`console: true`, below) are shown in the Agent Console. Staff and the owner can ask for an agent by name ("ask Rafa").

### Lead and meta (`lead-and-meta`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 1 | `orchestrator` | **Naomi** | Project Lead and Orchestrator | sonnet | Turns each request into a plan, runs independent experts in parallel, relays their handoffs, settles conflicts and hands the owner one answer or one change to approve. |
| 2 | `agent-builder` | **Theo** | Agent and Skill Builder (meta agent) | sonnet | Creates, reviews and improves the agents, skills and knowledge folders, and keeps this roster, CLAUDE.md, the validator and the Agent Console list in sync. |

### Architecture and platform (`architecture-and-platform`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 3 | `software-architect` | **Inés** | Software Architect | opus | Owns the static site + Functions design, the menu data flow (JSON → build → deploy, Blobs for sold-out), API contracts and decision records, and blocks anything that adds a server. |
| 4 | `netlify-engineer` | **Dario** | Netlify Platform Engineer | sonnet | Runs the Netlify project: netlify.toml, the validating build, Functions, Blobs stores, Image CDN, env vars on the Free plan, headers, deploys from main and rollbacks. |
| 5 | `security-engineer` | **Vera** | Security Engineer | opus | Threat-models the app and the Agent Console and reviews every change to Functions, secrets, Supabase sign-in, roles and the per-request token check, CSP, the content-only allowlist and the GitHub token. |

### Build (`build`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 6 | `frontend-engineer` | **Leo** | Front-end Engineer | sonnet | Builds the customer menu in plain HTML, CSS and ES modules: item cards with sizes, prices, calories, allergens and photos, search and filters, the language switch and the sold-out badge. |
| 7 | `pwa-mobile-engineer` | **Kai** | Mobile and PWA Engineer | sonnet | Makes the menu installable and fast on iPhone and Android: manifest, icons, iOS tags, install hint, and a service worker that keeps the menu and photos working on weak café Wi-Fi. |
| 8 | `agent-console-engineer` | **Nadia** | Agent Console Engineer | sonnet | Builds /console and its Functions: agent list with personalities, streamed chat, propose_menu_change operations validated by the schema, the diff, `super_admin` Approve → commit → redeploy, and background jobs. |
| 9 | `supabase-auth-engineer` | **Tomás** | Supabase Auth Engineer (new) | opus | Owns Supabase Auth for the console (D8–D11): sign up, log in, log out, reset password and Continue with Google in the browser; the `profiles` table, RLS and role protection SQL; the token + `super_admin` check in every Function; Supabase and Google dashboard setup, redirect URLs, SMTP and CSP. Never uses a Supabase secret key. |

### Menu data and compliance (`menu-and-compliance`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 10 | `menu-data-nutrition` | **Rafa** | Menu Data and Nutrition Expert (new) | sonnet | Owns data/menu.json and its JSON Schema, estimates nutrition from USDA FoodData Central, stores calories in FDA formats, and turns menu requests into valid, small operations. |
| 11 | `food-labeling-compliance` | **Hollyspitler** | Food Labeling and Allergen Compliance Expert (new) | sonnet | Reviews allergens (nine, including sesame), cross-contact wording, diet tags, FDA menu-labeling formats for a single shop, and the Miami-Dade sales-tax line before anything reaches customers. |

### Design (`design`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 12 | `ui-designer-apple-liquid-glass` | **Sable** | UI Designer, Apple Liquid Glass style | sonnet | Designs the visual layer in Apple's Liquid Glass style translated to the web (glass bars and chips, solid item cards), with tokens, icons and fallbacks that keep text readable. |
| 13 | `ux-designer-apple-hig` | **Wren** | UX Designer, Apple HIG | sonnet | Designs flows, navigation and microcopy that feel native on iPhone: browse, search and filter, item detail with allergens, language switch, install, offline and the console sign-in and approve flow. |

### Quality (`quality`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 14 | `qa-engineer` | **Omar** | QA and Test Engineer | sonnet | Writes and runs schema, display, search, Function, end-to-end, accessibility and real-device tests, and gives a pass or fail before the owner approves or ships anything. |

### Business (`business`)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 15 | `coffee-business-advisor` | **Lucía** | Coffee-Shop Business Advisor (carried over) | sonnet | Brings the Experts21 menu, pricing, brand and Miami customer knowledge into the app and keeps items, prices, descriptions and seasonal specials true to the business. |

### Customer and growth (`growth`, MenuGuard AI, D12 proposed)

| # | Agent ID | Name | Role | Model | Job |
|---|---|---|---|---|---|
| 16 | `customer-concierge` | **Abdur** | Customer Concierge (new) | sonnet | Owns the customer "Ask us" chat: answers only from approved menu data, never says "safe" or "allergen-free", sends severe allergies to staff with the allergy card. |
| 17 | `specials-planner` | **Benny** | Specials Planner (new) | sonnet | Suggests specials from the Miami forecast and the season; every suggestion is an owner-approved proposal, never a live change. |
| 18 | `content-writer` | **Joaquín** | Content Writer (new) | sonnet | Writes the site's page copy in English, Spanish and Haitian Creole; never invents the owner's story, customers or results. |
| 19 | `local-seo` | **Priya** | Local SEO Specialist (new) | sonnet | Owns titles, meta, hreflang and schema.org CafeOrCoffeeShop + Menu JSON-LD, built from confirmed data only. |
| 20 | `reviews-responder` | **Mateo** | Reviews Responder (new) | sonnet | Drafts replies to customer reviews for the owner to post; never posts, and escalates allergy or illness complaints. |
| 21 | `soldout-predictor` | **Odette** | Sold-out Predictor (new) | sonnet | Predicts likely sell-outs from the sold-out history, as suggestions for the owner; never changes availability. |

Personalities (Voice and Working style) live in each agent's `## Your personality` section; the build reads them for the console.

**Live Agent Console agents (owner decision 2026-12-10).** Exactly 9 agents have `console: true` in their frontmatter and run on **sonnet**: `orchestrator` (Naomi), `menu-data-nutrition` (Rafa), `food-labeling-compliance` (Hollyspitler), `customer-concierge` (Abdur), `specials-planner` (Benny), `content-writer` (Joaquín), `local-seo` (Priya), `reviews-responder` (Mateo) and `soldout-predictor` (Odette). Only these are built into the console Functions and `public/data/team.json` (the MenuGuard page's agent team), and the agents Functions refuse any other name server-side. The other 12 are developer agents: they work in Claude Code only. The public website concierge ("Ask us") stays on-device and rule-based; it is not a live AI call. `scripts/validate_team.py` checks the 9.

## 2. Skills and who uses them

Each skill is a folder in `.claude/skills/<skill>/SKILL.md`, preloaded into agents through the `skills:` field of their frontmatter. "Used by" shows which agents share each skill.

### Shared core

| # | Skill | What it does | Used by |
|---|---|---|---|
| 1 | `project-docs` | **Project docs.** Find, read and cite `docs/` (D1–D11, 01–05, decisions, build plan, samples, this roster) before answering. | all agents (21) |
| 2 | `official-docs-check` | **Official docs check.** Check Netlify, Claude, GitHub, Supabase, Google Identity, MDN, USDA, FDA/eCFR, Florida DOR, Apple, W3C docs before relying on a fact that can go stale. Adapted from Experts21 `web-verification`. | `agent-builder`, `software-architect`, `netlify-engineer`, `security-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `food-labeling-compliance`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer`, `supabase-auth-engineer`, `specials-planner`, `local-seo` (14) |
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
| 7 | `architecture-records` | **Architecture decision records.** Record decisions in `docs/decisions/` (D1–D11 are ADRs 0001–0011) and check work against them. | `software-architect`, `netlify-engineer`, `security-engineer`, `agent-console-engineer`, `supabase-auth-engineer` (5) |
| 8 | `netlify-functions` | **Netlify Functions.** Modern handlers, streaming, background jobs, code-based rate limits, 60 s / 15 min / 6 MB limits. | `software-architect`, `netlify-engineer`, `security-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `supabase-auth-engineer` (6) |
| 9 | `netlify-config-and-deploys` | **Netlify config and deploys.** `netlify.toml`, the validating build, headers, env vars on Free, Image CDN rewrite, deploys and rollbacks. | `software-architect`, `netlify-engineer`, `security-engineer` (3) |
| 10 | `netlify-blobs-availability` | **Blobs and "sold out today".** Availability store keyed by shop day, strong consistency, `super_admin`-only writes, merge over `menu.json`; `jobs` and `fdc` stores. | `software-architect`, `netlify-engineer`, `frontend-engineer`, `agent-console-engineer`, `qa-engineer` (5) |
| 11 | `usage-and-cost-control` | **Usage and cost control.** Keep Claude spend, USDA calls and Netlify Free usage capped and visible. | `orchestrator`, `netlify-engineer`, `agent-console-engineer`, `menu-data-nutrition` (4) |

### Front end and PWA

| # | Skill | What it does | Used by |
|---|---|---|---|
| 12 | `vanilla-web-frontend` | **Plain-web front end.** Semantic HTML, modern CSS, ES modules, safe rendering, item card structure. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `ui-designer-apple-liquid-glass`, `supabase-auth-engineer` (5) |
| 13 | `pwa-install` | **PWA manifest and install.** Manifest, icons, iOS tags, Android install button, iOS Share-menu hint. | `pwa-mobile-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` (4) |
| 14 | `service-worker-caching` | **Service worker caching.** Shell cache-first, menu stale-while-revalidate, photos bounded, availability network-first, console and auth routes never cached, versioned cache. | `netlify-engineer`, `frontend-engineer`, `pwa-mobile-engineer`, `qa-engineer` (4) |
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
| 25 | `llm-threat-modeling` | **LLM threat modeling.** OWASP LLM Top 10 applied to the console; `super_admin` approval on every menu change. | `agent-builder`, `software-architect`, `security-engineer`, `agent-console-engineer`, `supabase-auth-engineer` (5) |
| 26 | `secrets-and-sessions` | **Secrets and headers.** Env-var secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`, `USDA_FDC_API_KEY`, `PROPOSAL_SIGNING_SECRET`), public `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY`, never a Supabase secret key, Origin checks, proposal HMAC, CSP. The old staff password, owner passphrase and session cookie are superseded by D8–D10. | `netlify-engineer`, `security-engineer`, `agent-console-engineer`, `supabase-auth-engineer` (4) |
| 27 | `supabase-auth-flows` | **Supabase Auth flows (D8).** Browser sign up, log in, log out (local), forgot/reset password and Continue with Google (PKCE); client settings, vendoring, redirect URLs, Google setup, SMTP, CSP. | `ux-designer-apple-hig`, `security-engineer`, `agent-console-engineer`, `supabase-auth-engineer` (4) |
| 28 | `supabase-rls-and-roles` | **Supabase RLS and roles (D9).** `profiles` table, sign-up trigger, table-level revokes, select-own-row RLS, guard trigger, `private` helpers, first `super_admin`. | `security-engineer`, `supabase-auth-engineer` (2) |
| 29 | `supabase-token-verification` | **Token verification in Functions (D10).** Origin → Bearer → `getClaims` (ES256 JWKS) → claim checks → role from `profiles` under RLS, fail closed, `aal2` at Approve, docs/03 error codes. | `security-engineer`, `agent-console-engineer`, `qa-engineer`, `supabase-auth-engineer` (4) |

### Design and accessibility

| # | Skill | What it does | Used by |
|---|---|---|---|
| 30 | `apple-liquid-glass-visual` | **Liquid Glass visual design.** Glass for floating controls, solid content, CSS recipe with reduced-transparency and contrast fallbacks. | `ui-designer-apple-liquid-glass` (1) |
| 31 | `apple-hig-ux` | **Apple HIG UX.** Tab bar (Menu, Search, Info), item sheet, 44 pt targets, safe areas, flows and microcopy. | `pwa-mobile-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` (3) |
| 32 | `design-tokens` | **Design tokens.** Colour, type, spacing, radius, blur and motion as CSS variables with light and dark values, contrast recorded. | `frontend-engineer`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig` (3) |
| 33 | `accessibility-wcag22` | **Accessibility (WCAG 2.2 AA).** Item cards, allergens in words, EN/ES alt text, contrast, text size, `lang`, targets, filters, live regions. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `food-labeling-compliance`, `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `qa-engineer` (7) |

### Testing

| # | Skill | What it does | Used by |
|---|---|---|---|
| 34 | `test-automation` | **Test automation.** Schema negatives, display, search, Functions with mocks, Playwright phone e2e with offline, axe. | `frontend-engineer`, `pwa-mobile-engineer`, `agent-console-engineer`, `menu-data-nutrition`, `qa-engineer`, `supabase-auth-engineer` (6) |
| 35 | `real-device-testing` | **Real-device testing.** Install, offline, update prompt, console sign-in (email and Google), VoiceOver and TalkBack on real phones. | `pwa-mobile-engineer`, `ux-designer-apple-hig`, `qa-engineer` (3) |

### Coffee business (carried over)

| # | Skill | What it does | Used by |
|---|---|---|---|
| 36 | `menu-content` | **Menu content.** Items, EN/ES names and descriptions, sizes, prices, tags, options, photos and alt text in `data/menu.json`. | `frontend-engineer`, `menu-data-nutrition`, `qa-engineer`, `coffee-business-advisor` (4) |
| 37 | `brand-messaging` | **Brand messaging.** "Specialty coffee with Miami soul" voice in EN and ES; plain and exact for allergen, calorie and tax text. Carried over from Experts21. | `ui-designer-apple-liquid-glass`, `ux-designer-apple-hig`, `coffee-business-advisor` (3) |
| 38 | `customer-segmentation` | **Miami customer segments.** Experts21 segments plus customers with allergies, used to shape content, filters and flows. Carried over from Experts21. | `ux-designer-apple-hig`, `coffee-business-advisor` (2) |
| 39 | `bilingual-localization` | **Bilingual localization.** Natural Miami English and Spanish, exact allergen words, `lang` set right. Carried over from Experts21. | `frontend-engineer`, `food-labeling-compliance`, `ux-designer-apple-hig`, `coffee-business-advisor` (4) |
| 40 | `seasonal-menu-planning` | **Seasonal menu planning.** Seasonal and limited-time items with `availability.seasonal` windows and tags, planned around Miami's calendar. Adapted from Experts21. | `menu-data-nutrition`, `coffee-business-advisor` (2) |

### Customer and growth (MenuGuard AI)

| # | Skill | What it does | Used by |
|---|---|---|---|
| 41 | `customer-concierge-guardrails` | **Customer concierge guardrails.** Customer concierge guardrails. | `customer-concierge`, `food-labeling-compliance`, `qa-engineer` (3) |
| 42 | `weather-aware-specials` | **Weather aware specials.** Weather-aware specials. | `specials-planner` (1) |
| 43 | `web-copywriting` | **Web copywriting.** Web copywriting for the customer site. | `content-writer` (1) |
| 44 | `local-seo-schema` | **Local seo schema.** Local SEO and structured data. | `local-seo` (1) |
| 45 | `review-response-drafting` | **Review response drafting.** Review response drafting. | `reviews-responder` (1) |
| 46 | `sold-out-forecasting` | **Sold out forecasting.** Sold-out forecasting. | `soldout-predictor` (1) |

## 3. Skills by agent

| Agent | Name | Skills (`skills:` field) |
|---|---|---|
| `orchestrator` | Naomi | `project-docs`, `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `release-checklist`, `usage-and-cost-control`, `proposal-review` |
| `agent-builder` | Theo | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `claude-messages-api`, `llm-threat-modeling` |
| `software-architect` | Inés | `project-docs`, `official-docs-check`, `decision-memo`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `netlify-blobs-availability`, `menu-schema-and-validation`, `proposal-review`, `llm-threat-modeling` |
| `netlify-engineer` | Dario | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `netlify-blobs-availability`, `usage-and-cost-control`, `service-worker-caching`, `usda-fooddata-central`, `github-commit-api`, `secrets-and-sessions` |
| `security-engineer` | Vera | `project-docs`, `official-docs-check`, `decision-memo`, `release-checklist`, `architecture-records`, `netlify-functions`, `netlify-config-and-deploys`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions`, `supabase-auth-flows`, `supabase-rls-and-roles`, `supabase-token-verification` |
| `frontend-engineer` | Leo | `project-docs`, `vanilla-web-frontend`, `service-worker-caching`, `streaming-ui`, `menu-search-and-filters`, `netlify-blobs-availability`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `design-tokens`, `accessibility-wcag22`, `test-automation`, `menu-content`, `bilingual-localization` |
| `pwa-mobile-engineer` | Kai | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `service-worker-caching`, `apple-hig-ux`, `accessibility-wcag22`, `test-automation`, `real-device-testing` |
| `agent-console-engineer` | Nadia | `project-docs`, `official-docs-check`, `agent-and-skill-authoring`, `architecture-records`, `netlify-functions`, `netlify-blobs-availability`, `usage-and-cost-control`, `vanilla-web-frontend`, `streaming-ui`, `menu-schema-and-validation`, `claude-messages-api`, `github-commit-api`, `proposal-review`, `llm-threat-modeling`, `secrets-and-sessions`, `supabase-auth-flows`, `supabase-token-verification`, `accessibility-wcag22`, `test-automation` |
| `supabase-auth-engineer` | Tomás | `project-docs`, `official-docs-check`, `architecture-records`, `supabase-auth-flows`, `supabase-rls-and-roles`, `supabase-token-verification`, `secrets-and-sessions`, `netlify-functions`, `vanilla-web-frontend`, `llm-threat-modeling`, `test-automation` |
| `menu-data-nutrition` | Rafa | `project-docs`, `official-docs-check`, `netlify-functions`, `usage-and-cost-control`, `menu-schema-and-validation`, `usda-fooddata-central`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `menu-search-and-filters`, `proposal-review`, `test-automation`, `menu-content`, `seasonal-menu-planning` |
| `food-labeling-compliance` | Hollyspitler | `project-docs`, `official-docs-check`, `decision-memo`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `accessibility-wcag22`, `bilingual-localization`, `customer-concierge-guardrails` |
| `ui-designer-apple-liquid-glass` | Sable | `project-docs`, `official-docs-check`, `vanilla-web-frontend`, `pwa-install`, `apple-liquid-glass-visual`, `apple-hig-ux`, `design-tokens`, `accessibility-wcag22`, `brand-messaging` |
| `ux-designer-apple-hig` | Wren | `project-docs`, `official-docs-check`, `pwa-install`, `streaming-ui`, `menu-search-and-filters`, `fda-calorie-format`, `allergen-and-cross-contact`, `apple-hig-ux`, `supabase-auth-flows`, `design-tokens`, `accessibility-wcag22`, `real-device-testing`, `brand-messaging`, `customer-segmentation`, `bilingual-localization` |
| `qa-engineer` | Omar | `project-docs`, `official-docs-check`, `release-checklist`, `pwa-install`, `service-worker-caching`, `netlify-blobs-availability`, `menu-search-and-filters`, `menu-schema-and-validation`, `usda-fooddata-central`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `accessibility-wcag22`, `test-automation`, `supabase-token-verification`, `real-device-testing`, `menu-content`, `customer-concierge-guardrails` |
| `coffee-business-advisor` | Lucía | `project-docs`, `decision-memo`, `menu-schema-and-validation`, `fda-calorie-format`, `allergen-and-cross-contact`, `price-and-tax-display`, `proposal-review`, `menu-content`, `brand-messaging`, `customer-segmentation`, `bilingual-localization`, `seasonal-menu-planning` |
| `customer-concierge` | Abdur | `project-docs`, `customer-concierge-guardrails`, `allergen-and-cross-contact`, `bilingual-localization`, `menu-search-and-filters`, `llm-threat-modeling`, `test-automation` |
| `specials-planner` | Benny | `project-docs`, `official-docs-check`, `weather-aware-specials`, `seasonal-menu-planning`, `menu-content`, `proposal-review`, `usage-and-cost-control` |
| `content-writer` | Joaquín | `project-docs`, `web-copywriting`, `brand-messaging`, `bilingual-localization`, `allergen-and-cross-contact`, `customer-segmentation` |
| `local-seo` | Priya | `project-docs`, `official-docs-check`, `local-seo-schema`, `menu-schema-and-validation`, `bilingual-localization` |
| `reviews-responder` | Mateo | `project-docs`, `review-response-drafting`, `brand-messaging`, `bilingual-localization`, `allergen-and-cross-contact` |
| `soldout-predictor` | Odette | `project-docs`, `sold-out-forecasting`, `netlify-blobs-availability`, `usage-and-cost-control`, `test-automation` |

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
| Agent Console (list, chat, propose, approve, jobs) | `agent-console-engineer` | `security-engineer`, `supabase-auth-engineer`, `menu-data-nutrition`, `agent-builder`, `netlify-engineer` |
| Security review and secrets | `security-engineer` | `netlify-engineer`, `agent-console-engineer`, `supabase-auth-engineer` |
| Console sign-in: sign up, log in, log out, reset password, Continue with Google (D8) | `supabase-auth-engineer` | `agent-console-engineer`, `ux-designer-apple-hig`, `security-engineer`, `qa-engineer` |
| `profiles` table, RLS, role protection, first `super_admin` (D9) | `supabase-auth-engineer` | `security-engineer`, `software-architect`, `qa-engineer` |
| Token + `super_admin` check in every Function, `/api/me` (D10) | `supabase-auth-engineer` | `agent-console-engineer`, `netlify-engineer`, `security-engineer`, `qa-engineer` |
| Step-up at Approve: TOTP `aal2` (D11, proposed) | `supabase-auth-engineer` | `security-engineer`, `ux-designer-apple-hig`, `agent-console-engineer` |
| Supabase and Google dashboard setup, redirect URLs, SMTP, CSP `connect-src` | `supabase-auth-engineer` | `netlify-engineer`, `security-engineer` |
| Testing and accessibility checks | `qa-engineer` | `frontend-engineer`, `pwa-mobile-engineer`, `ux-designer-apple-hig`, `food-labeling-compliance` |
| Deploy, env vars, rollback | `netlify-engineer` | `security-engineer`, `qa-engineer` |
| Reviewing a console proposal before the owner clicks Approve | `orchestrator` | `food-labeling-compliance`, `menu-data-nutrition`, `security-engineer`, `qa-engineer`, `coffee-business-advisor` |
| Improving the agents over time | `agent-builder` | `orchestrator` |
| Customer "Ask us" chat (rules, red-team tests) | `customer-concierge` | `food-labeling-compliance`, `security-engineer`, `qa-engineer` |
| Weather- and season-based specials (proposals) | `specials-planner` | `coffee-business-advisor`, `menu-data-nutrition`, `food-labeling-compliance` |
| Site page copy (EN/ES/HT), MenuGuard AI page | `content-writer` | `coffee-business-advisor`, `food-labeling-compliance`, `ux-designer-apple-hig` |
| Titles, meta, schema.org JSON-LD | `local-seo` | `frontend-engineer`, `netlify-engineer` |
| Review reply drafts | `reviews-responder` | `coffee-business-advisor`, `food-labeling-compliance` (allergy complaints) |
| Sold-out forecasts (suggestions) | `soldout-predictor` | `netlify-engineer`, `security-engineer` (history storage) |

## 5. Notes

- **Only the orchestrator spawns agents** (it has the Agent tool). Every other agent has `disallowedTools: Agent` and ends its work with a `### Handoff` block that the orchestrator relays.
- **Knowledge:** every agent reads its whole `knowledge/<agent-id>/` folder (README, `docs/` notes from official sources with links, `examples/` with 2–3 worked examples) before answering and prefers it over memory. Run `cd knowledge && npm install && npm run examples` to check every example.
- **Reviewers that don't edit:** `security-engineer` and `food-labeling-compliance` review and report; the owner of the file makes the fix.
- **Menu changes** from the console are `propose_menu_change` operations, validated against the schema at proposal, at Approve and at build. Only a `super_admin` approves (D9–D10; D11 proposed: with `aal2`).
- **Supabase Auth (D8–D11):** `supabase-auth-engineer` (Tomás) builds sign-in, `profiles` + RLS and the per-request gate; `security-engineer` reviews every auth change. The tested SQL is `knowledge/supabase-auth-engineer/examples/profiles.sql`; the gate is `knowledge/supabase-auth-engineer/examples/lib/require-super-admin.mjs`. Nobody on the team uses or asks for a Supabase secret key (D10).
- **Models and personalities:** [agent-brains.md](agent-brains.md) lists every agent's model, why, voice and working style; the validator checks it against the agent files.
- **Planning guidance only:** allergen, labeling and tax answers are not legal or tax advice. Confirm with the kitchen, the roaster, a Florida CPA or attorney, or the FDA.
- **Carried over from Experts21:** `coffee-business-advisor` and the skills `decision-memo`, `team-orchestration`, `agent-and-skill-authoring`, `brand-messaging`, `customer-segmentation`, `bilingual-localization`, adapted `official-docs-check` and `seasonal-menu-planning`.
- **To change the team**, ask `agent-builder` (Theo); it follows `agent-and-skill-authoring` and runs `python3 scripts/validate_team.py`.
