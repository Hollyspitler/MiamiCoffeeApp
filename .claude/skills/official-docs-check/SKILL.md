---
name: official-docs-check
description: "Check current official documentation (Netlify, Claude API, GitHub REST, MDN, Open-Meteo, Apple HIG, W3C WCAG, Claude Code) before relying on a limit, header, model ID, API field or browser behaviour, and flag doc updates. Use whenever a fact may have changed since docs/ was written (December 2026)."
---

# Check the official docs

Adapted from Experts21 `web-verification`.

## Where to look first

| Topic | Official source |
|---|---|
| Netlify Functions, limits, env vars, deploys | docs.netlify.com |
| Claude Messages API, models, streaming, tool use | platform.claude.com/docs |
| GitHub contents, git trees, PAT permissions | docs.github.com |
| PWA, manifest, service workers, web APIs | developer.mozilla.org |
| Weather API, terms, limits | open-meteo.com/en/docs, /en/terms |
| Apple design | developer.apple.com/design/human-interface-guidelines |
| Accessibility | w3.org/WAI (WCAG 2.2) |
| Subagents and skills | code.claude.com/docs |

## Steps

1. Name the exact fact you need (for example "Netlify synchronous function time limit").
2. Fetch the official page. Prefer it over blogs, which you may use only to find the official page.
3. Record: value, URL, date checked.
4. If it differs from `docs/`, say so clearly and list the doc line to change in your handoff.

## Rules

- Never state a model ID, price, limit or header from memory when you can check it.
- If the page can't be reached, say "not verified" and keep the documented value.
