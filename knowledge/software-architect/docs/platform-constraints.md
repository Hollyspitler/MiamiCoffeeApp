# Platform constraints that shape the architecture

Sources (checked 2026-12-09):
- Netlify Functions configuration (limits): https://docs.netlify.com/build/functions/configuration/
- Netlify Functions API (config, streaming, rateLimit): https://docs.netlify.com/build/functions/api/
- Netlify custom headers: https://docs.netlify.com/manage/routing/headers/
- Netlify environment variables: https://docs.netlify.com/build/environment-variables/overview/
- Netlify deploys (continuous deployment): https://docs.netlify.com/deploy/create-deploys/
- Anthropic, Building effective agents: https://www.anthropic.com/engineering/building-effective-agents

## Hard limits (Netlify)

| Constraint | Value | Architectural consequence |
|---|---|---|
| Sync / streaming Function time | 60 s, fixed | Agent chat streams, caps `max_tokens`, aborts at ~55 s. Long jobs need a background Function (15 min) and somewhere to put the result |
| Buffered payload | 6 MB (binary ≈ 4.5 MB) | Proposals are small text files only. No image uploads through Functions |
| Streamed response | 20 MB | Fine for chat |
| Background payload | 256 KB | A background job's input must be small. Pass ids, not files |
| Memory | 1024 MB (Free plan can't change it) | Fine for scrypt (128 MiB) and JSON work |
| Env var scopes | Pro/Enterprise only | On Free (D2) secrets reach the build too, so the build must stay our own code |
| **Custom headers** | **Apply to static files only, not Function responses** | Every Function sets its own `Cache-Control`, `X-Content-Type-Options` and (if HTML) CSP |
| Header-based basic auth | Pro/Enterprise only | Owner sign-in lives in a Function |
| `rateLimit` in Function config | Exists (`windowLimit`, `windowSize`, `aggregateBy: ip`) | Candidates: `/api/staff/login`, `/api/agents/chat`, `/api/nutrition/estimate` (Free allows 2 code-based rules). Confirm it works on the Free plan before relying on it |
| Continuous deployment | Every push to the production branch deploys | D1: Approve = commit to `main` = deploy. Keep deploys cheap and fast |

## Patterns we use (Anthropic, Building effective agents)

- **Routing**: classify the input and send it to a specialised follow-up. That's the console's agent picker, and CLAUDE.md's routing rules.
- **Orchestrator-workers**: a central model breaks down the task, delegates, and synthesises. That's our `orchestrator`, used when sub-tasks can't be predicted.
- **Parallelization (sectioning)**: independent sub-tasks at once. That's the orchestrator's parallel briefs.
- **Evaluator-optimizer**: one generates, another evaluates against clear criteria. That's builder → `security-engineer`/`qa-engineer` review.
- Anthropic's advice: **start simple** and add multi-step agent systems only when simpler solutions fall short. Invest in the **agent-computer interface** (tool docs and tests), which for us means the `propose_menu_change` operations schema and its validation.

## Invariants (break only with an ADR + owner decision)

1. Static front end + Netlify Functions. No other servers, no database.
2. The browser talks only to our origin (`connect-src 'self'`).
3. Secrets only in env vars, read only in Functions.
4. Every write to `main` from the app passes allowlist + signature + `baseSha` + owner passphrase.
