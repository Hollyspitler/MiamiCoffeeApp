---
name: official-docs-check
description: "Check current official documentation (Netlify, Claude API, GitHub REST, Supabase Auth, Google Identity, MDN, USDA FoodData Central, FDA and eCFR, Florida DOR, Apple HIG, W3C WCAG, Claude Code) before relying on a limit, header, model ID, API field, regulation or browser behaviour, and flag doc updates. Use whenever a fact may have changed since docs/ was written (December 2026)."
---

# Check the official docs

Adapted from Experts21 `web-verification`.

## Where to look first

| Topic | Official source |
|---|---|
| Netlify Functions, Blobs, Image CDN, limits, env vars, deploys | docs.netlify.com |
| Supabase Auth, API keys, JWTs, RLS, supabase-js | supabase.com/docs (guides/auth, guides/database/postgres, reference/javascript) |
| Sign in with Google (console client, branding) | developers.google.com/identity, support.google.com/cloud |
| Claude Messages API, models, streaming, tool use | platform.claude.com/docs |
| GitHub contents, git blobs/trees/commits/refs, PAT permissions | docs.github.com |
| PWA, manifest, service workers, `Intl`, `lang` | developer.mozilla.org, web.dev |
| Nutrition data, API limits, licence | fdc.nal.usda.gov/api-guide |
| Menu labeling, allergens | fda.gov, ecfr.gov (21 CFR 101.11) |
| Florida sales tax | floridarevenue.com, leg.state.fl.us (§212.07) |
| JSON Schema, Ajv | json-schema.org, ajv.js.org |
| Apple design | developer.apple.com/design/human-interface-guidelines |
| Accessibility | w3.org/WAI (WCAG 2.2) |
| Subagents and skills | code.claude.com/docs |

## Steps

1. Name the exact fact (for example "FDC rate limit per hour").
2. Fetch the official page. Use blogs only to find the official page.
3. Record value, URL and date checked.
4. If it differs from `docs/` or a knowledge note, say so and list the line to change in your Handoff.

## Rules

- Never state a model ID, price, limit, header or legal rule from memory when you can check it.
- If the page can't be reached, say "not verified" and keep the documented value.
