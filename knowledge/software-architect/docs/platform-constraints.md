# Platform constraints that shape the architecture

Sources (checked 2026-12-09):
- Netlify Functions configuration (limits): https://docs.netlify.com/build/functions/configuration/
- Netlify Functions API (config, streaming, rateLimit): https://docs.netlify.com/build/functions/api/
- Netlify custom headers: https://docs.netlify.com/manage/routing/headers/
- Netlify environment variables: https://docs.netlify.com/build/environment-variables/overview/
- Netlify deploys (continuous deployment): https://docs.netlify.com/deploy/create-deploys/
- Anthropic, Building effective agents: https://www.anthropic.com/engineering/building-effective-agents
- Supabase Auth, API keys and RLS (accessed 2026-12-09): https://supabase.com/docs/guides/auth, https://supabase.com/docs/guides/getting-started/api-keys, https://supabase.com/docs/guides/database/postgres/row-level-security (details: `knowledge/supabase-auth-engineer/`)

## Hard limits (Netlify)

| Constraint | Value | Architectural consequence |
|---|---|---|
| Sync / streaming Function time | 60 s, fixed | Agent chat streams, caps `max_tokens`, aborts at ~55 s. Long jobs need a background Function (15 min) and somewhere to put the result |
| Buffered payload | 6 MB (binary ≈ 4.5 MB) | Proposals are small text files only. No image uploads through Functions |
| Streamed response | 20 MB | Fine for chat |
| Background payload | 256 KB | A background job's input must be small. Pass ids, not files |
| Memory | 1024 MB (Free plan can't change it) | Fine for JSON work and supabase-js. No password hashing in Functions: Supabase Auth owns passwords (D8) |
| Env var scopes | Pro/Enterprise only | On Free (D2) secrets reach the build too, so the build must stay our own code |
| **Custom headers** | **Apply to static files only, not Function responses** | Every Function sets its own `Cache-Control`, `X-Content-Type-Options` and (if HTML) CSP |
| Header-based basic auth | Pro/Enterprise only | Sign-in is Supabase Auth, browser → Supabase directly (D8). Functions only verify the access token and read the role (D10) |
| `rateLimit` in Function config | Exists (`windowLimit`, `windowSize`, `aggregateBy: ip`) | Candidates: `/api/agents/chat`, `/api/nutrition/estimate` (Free allows 2 code-based rules). Sign-in, sign-up and reset limits are Supabase's own. Confirm it works on the Free plan before relying on it |
| Continuous deployment | Every push to the production branch deploys | D1: Approve = commit to `main` = deploy. Keep deploys cheap and fast |

## Patterns we use (Anthropic, Building effective agents)

- **Routing**: classify the input and send it to a specialised follow-up. That's the console's agent picker, and CLAUDE.md's routing rules.
- **Orchestrator-workers**: a central model breaks down the task, delegates, and synthesises. That's our `orchestrator`, used when sub-tasks can't be predicted.
- **Parallelization (sectioning)**: independent sub-tasks at once. That's the orchestrator's parallel briefs.
- **Evaluator-optimizer**: one generates, another evaluates against clear criteria. That's builder → `security-engineer`/`qa-engineer` review.
- Anthropic's advice: **start simple** and add multi-step agent systems only when simpler solutions fall short. Invest in the **agent-computer interface** (tool docs and tests), which for us means the `propose_menu_change` operations schema and its validation.

## Invariants (break only with an ADR + owner decision)

1. Static front end + Netlify Functions. No other servers, no database of our own. One exception: Supabase Auth plus the `public.profiles` table for roles (D8–D10).
2. The browser talks only to our origin and the Supabase project (`connect-src 'self' https://<ref>.supabase.co`).
3. Secrets only in env vars, read only in Functions. Supabase: publishable key only (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, public config); never a secret or `service_role` key (D10).
4. Every write to `main` from the app passes allowlist + signature (`PROPOSAL_SIGNING_SECRET`) + `baseSha` + a verified `super_admin` token with `aal2` (D9, D10, D11 proposed).
