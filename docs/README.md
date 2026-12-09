# Miami Coffee Shop Menu: research docs

Research for **Miami Coffee Shop Menu**, the installable digital menu (PWA) for Miami Coffee Co., deployed on Netlify. Customers browse drinks, food and seasonal specials. Each item shows its photo, price and calories per size, caffeine, sugar, allergens, dietary tags, milk and add-on options with their cost and calories, and whether it's sold out today. They can search, filter by category or diet, and switch between English and Spanish.

The menu lives in the repo as **`data/menu.json`**, validated by a JSON Schema, as the single source of truth. Missing nutrition is estimated from **USDA FoodData Central** and marked "estimated" until staff confirm. Staff use an **Agent Console** to chat with the expert agents, and an agent's proposed menu change is committed only when the **owner** approves it.

These docs are context for the expert agents. Each file stands on its own and ends with its sources.

| # | File | What it covers |
|---|---|---|
| 1 | [01-use-case-and-menu-data-model.md](01-use-case-and-menu-data-model.md) | Fields a coffee menu needs, the JSON Schema, USDA estimates, FDA calorie and allergen rules for a single shop, prices and Miami-Dade sales tax, search and filters |
| 2 | [02-installability-and-offline.md](02-installability-and-offline.md) | Installing on iPhone and Android, caching the menu and photos for weak Wi-Fi, updating the cache, when Capacitor would be needed |
| 3 | [03-architecture.md](03-architecture.md) | Static site + Netlify Functions, menu change → build → redeploy, image optimization, "sold out today" with Netlify Blobs, limits, env vars |
| 4 | [04-agent-console-and-security.md](04-agent-console-and-security.md) | Agent list with personalities, chat, schema-checked proposals and diff, owner Approve → commit → redeploy, long jobs, staff password, token, allowlist, rate limits |
| 5 | [05-testing-and-accessibility.md](05-testing-and-accessibility.md) | Schema, display, search/filter, offline and console tests, and WCAG 2.2 AA for item cards, allergens, photos, contrast, text size and `lang` |
| – | [setup.md](setup.md) | Owner's go-live steps: Netlify environment variables, password hashes, GitHub token scope, spend limit, checks and rollback |
| — | [samples/](samples/) | `menu.schema.json`, a valid `menu.sample.json`, the validator, 19 passing tests, the USDA estimate demo |
| — | [expert-roster.md](expert-roster.md) | The agent team: 14 agents with names and personalities, 37 skills, who uses which, who does what |

## Owner decisions

| # | Decision | Date |
|---|---|---|
| D1 | **Approve commits straight to `main`.** One click = one commit = a production deploy | 2026-12-09 |
| D2 | **Netlify Free plan** for now. No env-var scopes. 2 code-based rate-limit rules | 2026-12-09 |
| D3 | **Fine-grained personal access token**: this repo only, Contents read/write, no Workflows, 90-day expiry | 2026-12-09 |
| D4 | **Scope is the digital menu app only** | 2026-12-09 |
| D5 | **The console edits content only:** `data/menu.json` (via validated operations) and `public/images/menu/`. Code changes go through Claude Code with review | 2026-12-09 |
| D6 | **Staff chat with a shared staff password. Only the owner approves** (owner passphrase at Approve) | 2026-12-09 |
| D7 | **Every agent has a name and personality**, shown in the console | 2026-12-09 |

## Still open

1. **Netlify Free plan features to confirm:** whether **Blobs** and **Image CDN** are included or metered on Free. The docs pages don't say. Fallbacks are in doc 03.
2. **Sales tax at the shop's address:** 7% in most of Miami-Dade. Some resort-tax cities add a local food-and-beverage tax. Confirm with an accountant (doc 01).
3. **Allergen notice wording:** match it to what the kitchen really handles (doc 01).
4. **Real menu, prices and nutrition:** the sample is illustrative. Caffeine for espresso and cold brew should come from the roaster.
5. **The repo is public:** agent prompts and the menu are readable by anyone. Consider making it private before agent commits go live.
6. **Claude model defaults and a monthly spend limit** in the Claude Console.

## The team

`docs/expert-roster.md` is the source of truth: an orchestrator (Marisol), a meta agent (Theo) and 12 experts, including **Rafa** (`menu-data-nutrition`: `menu.json`, JSON Schema, USDA FoodData Central, FDA calorie formats) and **Celeste** (`food-labeling-compliance`: nine allergens, cross-contact wording, FDA menu labeling for a single shop, the Miami-Dade tax line). Each agent has a knowledge folder in `knowledge/<agent-id>/`. `python3 scripts/validate_team.py` checks that everything agrees.

## Key facts

- Menu prices are shown **before tax**. Calories follow FDA formats (rounding, "150/210 Cal", "60-120 Cal", the 2,000-calorie statement) voluntarily, since a single shop isn't covered by the chain rule.
- The **nine** major allergens include **sesame** (since 2023-01-01).
- Netlify sync and streaming Functions stop at **60 s**. Background Functions run up to **15 min** (Free plan included).
- USDA FDC: **1,000 requests/hour/IP** with a key, CC0 data, credit FDC.
