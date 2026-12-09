---
name: release-checklist
description: "Run the pre-merge and pre-deploy checklist for the Miami Coffee Co. PWA and know how to roll back. Use before any push to main, before the owner clicks Approve on a larger change, and after every production deploy."
---

# Release checklist

Every push to `main` deploys production (D1), so this checklist runs **before** the push.

## Before pushing or approving

- [ ] Change is inside the agreed scope. No new server, database or paid service without an owner decision.
- [ ] `npm test` (unit + Function) green. Playwright e2e green against `netlify dev`.
- [ ] axe: no serious or critical violations on changed pages.
- [ ] `security-engineer` reviewed anything touching `netlify/`, `netlify.toml`, headers, auth, the console or env variables.
- [ ] Service-worker cache version changes on deploy (commit SHA injected).
- [ ] No secrets, tokens, keys or `.env` files in the diff (`git diff --cached`).
- [ ] Docs updated if behaviour, limits or decisions changed.
- [ ] Commit message says what changed and why. Agent proposals carry the `Proposed-by-agent` / `Approved-by` trailers.

## After the deploy

- [ ] Netlify deploy succeeded. Function logs show no new errors.
- [ ] Smoke test on a phone: home loads, drink pick shows, menu and hours correct, console sign-in works.
- [ ] Installed PWA picks up the change (reopen the app).

## Roll back

1. Fastest: in Netlify, publish the previous successful deploy.
2. Then fix `main`: `git revert <sha>` and push (this redeploys), so the repo matches what's live.
3. Note what happened and the fix in the handoff.
