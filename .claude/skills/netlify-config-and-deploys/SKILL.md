---
name: netlify-config-and-deploys
description: "Own netlify.toml, build command, publish and functions directories, security headers, environment variables and deploy contexts, continuous deployment from main, build hooks and rollbacks for the Miami Coffee Co. app on the Netlify Free plan. Use for any change to how the site builds, deploys or is configured."
---

# Netlify config and deploys

## Baseline `netlify.toml`

```toml
[build]
  command = "node scripts/build-agents.mjs"
  publish = "public"
[functions]
  directory = "netlify/functions"
```

Plus the `[[headers]]` blocks from `docs/03-architecture.md` (CSP, nosniff, referrer, permissions, `no-cache` for `/sw.js`). **Netlify custom headers apply only to static files, not to Function responses.** Every Function sets its own `Cache-Control`, `X-Content-Type-Options` (and a CSP if it ever returns HTML). **Never put secrets in `netlify.toml`.** It's committed, the repo is public, and file values override the UI.

## Environment variables (decision D2: Free plan)

- Scopes can't be restricted on Free, so every variable also reaches the build. The build script must never print `process.env`.
- Use per-context values: `GITHUB_TOKEN` is **Production only**. Deploy Previews and Branch deploys get no GitHub token.
- Mark values "Contains secret values" if the plan offers it.
- After changing a variable, trigger a new deploy.

| Variable | Contexts |
|---|---|
| `ANTHROPIC_API_KEY`, `SESSION_SECRET`, `OWNER_PASSPHRASE_HASH` | Production (+ Local dev with test values) |
| `GITHUB_TOKEN`, `GITHUB_REPO` | Production only |
| `OPEN_METEO_API_KEY` (if commercial plan), `CLAUDE_MODEL` | All |

## Deploys

- Continuous deployment from `main` (D1: Approve commits there, which redeploys).
- Local: `netlify dev`. Manual: `netlify deploy --prod` (rare).
- Build hook URLs are secrets.
- Rollback: publish the previous deploy in Netlify, then `git revert` on `main`.
- Watch Free-plan usage (build minutes, function calls, bandwidth) in the Netlify dashboard. See `usage-and-cost-control`.
