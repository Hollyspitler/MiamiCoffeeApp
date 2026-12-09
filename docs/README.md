# Miami Coffee Co. — research docs

Research for the **Miami Coffee Co. customer app**: a mobile-friendly, installable web app (PWA) on Netlify. Customers see the menu, hours, location and a **"today's drink pick"** (iced or hot, based on Miami's weather from Open-Meteo). The owner gets an **Agent Console** for chatting with the shop's expert agents (`.claude/agents/`). Agents can propose code changes, and nothing is committed until the owner clicks **Approve**.

These docs give context to the team of expert agents we build next. Each file stands on its own and ends with its sources.

| # | File | What it covers |
|---|------|----------------|
| 1 | [01-use-case-and-drink-pick.md](01-use-case-and-drink-pick.md) | Who the app is for, the Open-Meteo request, and the rules that turn weather into a drink pick |
| 2 | [02-pwa-installability.md](02-pwa-installability.md) | What makes the app installable on iPhone and Android: manifest, icons, service worker, iOS tags |
| 3 | [03-architecture.md](03-architecture.md) | Static Netlify site + Netlify Functions: folder layout, endpoints, limits, environment variables |
| 4 | [04-agent-console-and-security.md](04-agent-console-and-security.md) | Agent Console design: listing agents, chatting through a Function, propose → Approve → commit → redeploy, and the security model |
| 5 | [05-testing-and-accessibility.md](05-testing-and-accessibility.md) | Unit, end-to-end, install, security and accessibility tests (WCAG 2.2 AA) |
| — | [expert-roster.md](expert-roster.md) | The 13 expert agents that design, build, test, deploy and run the app, and the skills they share |

## Owner decisions (recorded 2026-12-09)

| # | Decision | What it means | Where it's applied |
|---|---|---|---|
| D1 | **Approve commits straight to `main`.** No pull request and no proposal branch | One click on Approve makes one commit on `main`, and Netlify redeploys production from it. The safety net is the server-side allowlist, the signed proposal, the `baseSha` check, the owner's passphrase on Approve, and `git revert` / Netlify rollback to undo | Doc 4, section 4.3 |
| D2 | **Stay on the Netlify Free plan for now** | Environment-variable **scopes** can't be restricted on Free, so every variable reaches builds as well as Functions. Per-deploy-context values are still used, so `GITHUB_TOKEN` is set for **Production only** | Doc 3, environment variables |
| D3 | **Use a fine-grained personal access token** for GitHub | One repo only (`MiamiCoffeeApp`), **Contents: read and write**, no Workflows permission, 90-day expiry, rotated on a calendar reminder | Doc 4, GitHub token |

### Still open

1. **Open-Meteo licence.** The free tier is for non-commercial use only. A business's customer app probably counts as commercial use, so plan on a paid Open-Meteo API key (it goes in an environment variable). See doc 1.
2. **The repo is public.** Anything in it, agent prompts included, can be read by anyone. Never commit secrets. Consider making the repo private before agents can write to it. See doc 4.
3. **Claude model and spend.** Pick a default model for agent chat (Haiku 5.5 is cheapest, Sonnet 5.5 is the middle option) and set a monthly spend limit in the Claude Console. See doc 4.
4. **Shop name.** "Miami Coffee Co." is a working title. In Experts21 the name was still open. See the expert roster.

## Key facts at a glance

- Shop coordinates for the weather call: Miami, 25.7617, -80.1918, time zone `America/New_York`. Replace these with the shop's exact address once it's confirmed.
- Netlify synchronous and streaming functions stop after **60 seconds**. Agent chat must stream and cap `max_tokens`.
- A commit to `main` triggers a Netlify production deploy through continuous deployment, so **Approve = commit = redeploy**.
- The GitHub token is a **fine-grained personal access token** limited to this one repo, with **Contents: read and write** only, and an expiry date.

## Glossary

- **PWA**: Progressive Web App. A website that can be installed to the home screen and opened like an app.
- **Netlify Function**: server code that runs on request. This is where secrets (Claude key, GitHub token) live. The browser never sees them.
- **Agent**: a Markdown file in `.claude/agents/` with YAML frontmatter (`name`, `description`, optional `model`, `tools`), followed by a body that becomes the agent's system prompt.
- **Proposal**: a set of file changes an agent suggests. It's shown as a diff and committed only on Approve.
