---
name: release-checklist
description: "Run the pre-push and post-deploy checklist for the Miami Coffee Shop Menu (menu valid, tests green, accessibility, security and labeling review, cache version bumped) and know how to roll back. Use before any push to main or owner Approve, since every push deploys production (D1)."
---

# Release checklist

Every push to `main` deploys production (D1), so this runs **before** the push.

## Before pushing or approving

- [ ] Change is inside scope (D4, D5). No new server, database or paid service without an owner decision.
- [ ] `data/menu.json` validates (schema + semantic checks). `menuVersion` bumped if the menu changed.
- [ ] Unit and Function tests green. Playwright e2e green on phone viewports.
- [ ] axe: no serious or critical violations on changed pages.
- [ ] `security-engineer` reviewed anything touching `netlify/`, `netlify.toml`, headers, auth, the console or env vars.
- [ ] `food-labeling-compliance` reviewed new or changed calories, allergens, diet tags, notices or price/tax wording.
- [ ] Service-worker cache name changes (`menuVersion` + commit SHA).
- [ ] No secrets, tokens, keys or `.env` files in the diff (`git diff --cached`).
- [ ] Docs updated if behaviour, limits or decisions changed.
- [ ] Commit message says what changed and why. Console commits carry the `Proposed-by-agent` / `Approved-by` trailers.

## After the deploy

- [ ] Netlify deploy succeeded. Function logs show no new errors.
- [ ] Phone smoke test: menu loads, prices and calories right, allergen lines show, language switch works, sold-out badge works, console sign-in works.
- [ ] Installed PWA shows "Menu updated — tap to refresh" and then the change.

## Roll back

1. Fastest: in Netlify, publish the previous successful deploy.
2. Then fix `main`: `git revert <sha>` and push (this redeploys), so the repo matches what's live.
3. Note what happened and the fix in the Handoff.
