---
name: project-docs
description: "Find, read and cite the Miami Coffee Shop Menu docs in docs/ (README owner decisions D1–D11, 01 menu data model, 02 installability and offline, 03 architecture, 04 Agent Console and security, 05 testing and accessibility, samples/, expert-roster). Use before any design, build, data, compliance, test, deploy or console answer so it follows the recorded decisions."
---

# Use the project docs

## Map

| File | Read it for |
|---|---|
| `docs/README.md` | Owner decisions **D1–D11**, what's still open, key facts. Decisions win over anything older |
| `docs/01-use-case-and-menu-data-model.md` | Fields, JSON Schema, USDA estimates, FDA calorie and allergen rules, prices and Miami-Dade tax, search and filters |
| `docs/samples/` | `menu.schema.json`, `menu.sample.json`, validator, 19 tests, USDA estimate demo |
| `docs/02-installability-and-offline.md` | Manifest, install on iPhone and Android, service-worker routes, cache updates, storage eviction, Capacitor |
| `docs/03-architecture.md` | Layout, menu change → build → deploy, Image CDN, Blobs availability, Function paths and limits, env vars, `netlify.toml` |
| `docs/04-agent-console-and-security.md` | Agent list and personalities, chat, `propose_menu_change`, three validations, Approve → commit, roles, allowlist, token, threats |
| `docs/05-testing-and-accessibility.md` | Test cases for data, display, search, offline, console, and WCAG 2.2 AA |
| `docs/expert-roster.md` | Who owns what, which skills each agent has |
| `docs/decisions/` | Architecture decision records (if present) |

## Fixed constraints (never break without an owner decision)

- Static front end on Netlify + Netlify Functions. **No other servers.** Netlify Blobs only for operational state.
- `data/menu.json`, validated by `data/menu.schema.json`, is the single source of truth.
- Secrets only in Netlify environment variables, read only inside Functions. The repo is public.
- **D1** Approve commits to `main` · **D2** Netlify Free · **D3** fine-grained PAT · **D4** menu app only · **D5** console edits content only · **D6** ~~shared staff password~~ superseded by D8–D10 · **D7** every agent has a name and personality · **D8** Supabase Auth (email + password, Continue with Google) · **D9** roles in `public.profiles` (`user` / `super_admin`, RLS) · **D10** publishable key only, token + role checked in every console Function · **D11** (proposed) TOTP `aal2` at Approve.

## Steps

1. Read the decision table in `docs/README.md`, then the doc for your topic.
2. Quote the section you rely on: `(docs/03-architecture.md, "Functions and limits")`.
3. If the docs are silent, say so and propose an addition. Don't invent a rule.
4. If your work changes a fact in the docs, list the doc and line to update in your Handoff.
