---
name: project-docs
description: "Find, read and cite the Miami Coffee Co. app docs in docs/ (README decisions, 01 use case and drink pick, 02 PWA, 03 architecture, 04 Agent Console and security, 05 testing and accessibility, expert-roster). Use before any design, build, test, deploy or console answer so it follows the recorded decisions."
---

# Use the project docs

## Map

| File | Read it for |
|---|---|
| `docs/README.md` | Owner decisions **D1–D3** and what is still open. Decisions win over anything older |
| `docs/01-use-case-and-drink-pick.md` | Who the app is for, the Open-Meteo request, the `pickDrink` rules, licence |
| `docs/02-pwa-installability.md` | Manifest, icons, iOS tags, install button, service worker routes |
| `docs/03-architecture.md` | Folder layout, `netlify.toml`, Function paths, limits, env variables |
| `docs/04-agent-console-and-security.md` | Agent list, chat, propose → Approve → commit, allowlist, threat model |
| `docs/05-testing-and-accessibility.md` | Test cases, installability checks, WCAG 2.2 AA table |
| `docs/expert-roster.md` | Who owns what, which skills each agent has |
| `docs/decisions/` | Architecture decision records (if present) |

## Fixed constraints (never break without an owner decision)

- Static front end on Netlify + Netlify Functions. **No other servers**, no database.
- Secrets only in Netlify environment variables, read only inside Functions.
- **D1:** Approve commits straight to `main`. **D2:** Netlify Free plan (no env scopes). **D3:** fine-grained PAT, this repo only, Contents read/write.
- Agents can't commit anything outside the allowlist in doc 04.

## Steps

1. Read the decision table in `docs/README.md` first, then the doc for your topic.
2. Quote the section you rely on: `(docs/03-architecture.md, "Limits")`.
3. If the docs are silent, say so and propose an addition. Don't invent a rule.
4. If your work changes a fact in the docs, list the doc and the line to update in your handoff.
