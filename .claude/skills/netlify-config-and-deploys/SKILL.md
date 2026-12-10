---
name: netlify-config-and-deploys
description: "Own netlify.toml, the build command (scripts/build.mjs), publish and functions directories, security headers, environment variables and deploy contexts on the Free plan, continuous deployment from main, Image CDN rewrites and rollbacks for the Miami Coffee Shop Menu. Use for any change to how the site builds, deploys or is configured."
---

# Netlify config and deploys

Source: `docs/03-architecture.md`.

## Baseline `netlify.toml`

```toml
[build]
  command = "node scripts/build.mjs"
  publish = "public"
[functions]
  directory = "netlify/functions"
```

Plus the `[[headers]]` blocks from doc 03 (CSP, nosniff, referrer, `no-cache` for `/sw.js`, `max-age=0, must-revalidate` for `/data/menu.json`) and the Image CDN rewrite `/img/menu/* → /.netlify/images?url=/images/menu/:splat&w=600 200`. **Custom headers apply only to static files.** Never put secrets in `netlify.toml`: it's committed, the repo is public, and file values override the UI.

## The build (`scripts/build.mjs`)

1. Validate `data/menu.json` against `data/menu.schema.json` + semantic checks. **Any error fails the deploy.**
2. Copy it to `public/data/menu.json`.
3. Write `menuVersion` + commit SHA into `public/sw.js` as the cache name.
4. Generate the console agent list from `.claude/agents/**`, `console: true` agents only: name, display name, role, model, personality. Never prompt bodies in `public/`.
5. Never print `process.env` (Free plan: every variable reaches the build).

## Environment variables (D2: Free plan)

| Variable | Contexts |
|---|---|
| `ANTHROPIC_API_KEY`, `PROPOSAL_SIGNING_SECRET` | Production (+ local test values) |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (public values, injected into the console at build; never a Supabase secret key, D10) | All |
| `GITHUB_TOKEN`, `GITHUB_REPO` | **Production only** |
| `USDA_FDC_API_KEY` | Production (+ local `DEMO_KEY`) |
| `CLAUDE_MODEL` | All |

Mark "Contains secret values" if the plan offers it. Redeploy after changing a variable.

## Deploys

- Continuous deployment from `main` (D1: Approve commits there).
- Local: `netlify dev`. Build hook URLs are secrets.
- Rollback: publish the previous deploy in Netlify, then `git revert` on `main`.
- Watch Free-plan usage (build minutes: every Approve is a build, function calls, bandwidth). Open: whether Blobs and Image CDN are included on Free. The fallback is pre-resizing images in the build.
