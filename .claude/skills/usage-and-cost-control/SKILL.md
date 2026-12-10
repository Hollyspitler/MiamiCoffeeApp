---
name: usage-and-cost-control
description: "Keep Claude API spend, USDA FoodData Central calls and Netlify Free-plan usage (build minutes, function calls, Blobs, Image CDN) inside limits with caps, caching and alerts. Use when adding a feature that calls an API, choosing a model, setting max_tokens, planning a bulk job, or when the owner asks what the app costs to run."
---

# Usage and cost control

The owner is cost-conscious and avoids debt. Every recurring cost must be visible and capped.

## Levers

| Cost | Control |
|---|---|
| Claude API | Monthly spend limit in the Claude Console. Dedicated key. Default model per agent (`haiku`/`sonnet` before `opus`; the 9 live console agents use `sonnet` by owner decision 2026-12-10, about half of Opus per token, see `docs/agent-brains.md`). `max_tokens` ≈ 1,500. History ≈ 20 turns. Staff-only access. Rate limit on `/api/agents/chat` |
| USDA FDC | Free, 1,000 requests/hour/IP. Cache each `fdcId` in Blobs `fdc`. Bulk re-estimates as one background job, not 40 chats |
| Netlify Free | Every Approve is a build, so batch menu edits into one proposal. Sold-out toggles use Blobs, not redeploys. Watch function calls and bandwidth. Image CDN caches each transformation |
| GitHub | Free |

## Steps

1. Estimate calls per day and cost per call for the change. Show the monthly figure.
2. Add the cap or cache that keeps it bounded.
3. Put the numbers in the Handoff and, if new, in `docs/03-architecture.md`.

## Rules

- Check prices and plan limits on the official pages (`official-docs-check`). Never quote from memory.
- Any new paid service needs a `decision-memo` for the owner.
