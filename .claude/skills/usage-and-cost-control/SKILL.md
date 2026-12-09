---
name: usage-and-cost-control
description: "Keep Claude API spend, Open-Meteo calls and Netlify Free-plan usage inside limits with caps, caching and alerts. Use when adding a feature that calls an API, choosing a model, setting max_tokens, or when the owner asks what the app costs to run."
---

# Usage and cost control

The owner is cost-conscious and avoids debt. Every recurring cost must be visible and capped.

## Levers

| Cost | Control |
|---|---|
| Claude API | Spend limit in the Claude Console. Dedicated key. Default model per agent (`haiku`/`sonnet` before `opus`). `max_tokens` ≈ 1,500. History capped at ~20 turns. Owner-only access |
| Open-Meteo | One cached `/api/weather` response for everyone (`max-age=900`), so ~100 calls a day at most. Commercial plan only if the owner chooses it (still open) |
| Netlify Free | Static files are cheap. Count function calls (weather is cached at the CDN). Avoid scheduled functions unless needed. Watch build minutes, since every Approve is a build |
| GitHub | Free |

## Steps

1. Estimate calls per day and cost per call for the change. Show the monthly figure.
2. Add the cap or cache that keeps it bounded.
3. Write the numbers into the handoff and, if they're new, into `docs/03-architecture.md`.

## Rules

- Check prices on the official pages (see `official-docs-check`). Never quote from memory.
- Any new paid service needs a `decision-memo` for the owner.
