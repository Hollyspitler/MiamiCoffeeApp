# 0013. Live Miami weather on Home (NWS) and a sandboxed Live demo page

Date: 2026-12-10 · Status: **proposed** (the owner asked for both on 2026-12-10 for a school pitch; confirmed when the owner merges branch `claude/relaxed-archimedes-whd17q`) · Deciders: owner · Owner: Holly

**Recommendation:** accept both, with the limits below. **Confidence:** Medium: the weather part reverses an earlier owner decision, so only the owner can confirm it. **Decide by:** before merging this branch to `main`.

## Context

- D4 removed the customer weather suggestion for drinks, and ADR 0012 (D12, proposed) kept weather for `specials-planner` only ("never in the customer site"). `scripts/validate_team.py` enforced that.
- For the live pitch the owner asked for the current Miami temperature on Home with the owner's weather-appropriate pick from existing menu items, and a "Live demo" page that runs the MenuGuard flow end to end with no keys, cost or real commit.
- ADR 0012 open item 1 already said Open-Meteo's free tier is non-commercial and pointed to the National Weather Service API.

## Options

| | A. Weather in a Netlify Function (NWS) | B. Weather in the browser | C. Do nothing |
|---|---|---|---|
| Monthly cost | $0 (NWS is free, no key) | $0 | $0 |
| CSP | stays `connect-src 'self' <supabase>` | would need `https://api.weather.gov` added, and the browser can't set the User-Agent NWS asks for | unchanged |
| Reliability | one cached upstream call serves everyone; stale reading up to 3 h; widget hides on failure | every phone calls NWS | n/a |
| Reverses D4/D12? | yes (customer site) | yes | no |

## Decision (proposed)

1. **Weather on Home (A).** `GET /api/weather` (`netlify/functions/weather.mjs`) calls `api.weather.gov` for one fixed point in Miami (the caller cannot choose a location), sends a `User-Agent` (optional env var `NWS_USER_AGENT`, not a secret), caches for 10 minutes, serves a stale reading for up to 3 hours if NWS fails, and otherwise returns 503 so the page hides the widget. It only follows `https://api.weather.gov/` links and returns four sanitised fields. The pick comes from the owner's `weatherPicks` in `data/menu.json` (existing items only, validated), skips items that are sold out or contain what the customer avoids, and needs no AI. No customer data is sent anywhere. `specials-planner` keeps its own forecast-to-proposal job.
2. **Live demo page (`#demo`).** Scripted agents (Naomi, Rafa, Hollyspitler) run in the browser with no network call. They use the real validator (the menu schema compiled to standalone code at build time, so the CSP needs no `unsafe-eval`), the real operations code and the real allergen logic. "Approve" only stores the changed menu in this tab's `sessionStorage`, under a permanent "Demo — not the real menu" label, with Reset. It never calls `/api/agents`, GitHub or Supabase (a unit test scans the code and an e2e test records every request).
3. `scripts/validate_team.py` now allows weather only in the named Home-widget files, not everywhere.

## Risks and how they are reduced

- **Reverses D4/D12 for the customer site.** Limited to one read-only widget; the owner confirms or removes it by deleting `weatherPicks` (the widget then shows only the temperature) or the Function.
- **NWS availability and etiquette.** Cached, identified by a User-Agent, never blocks the page. Set `NWS_USER_AGENT` to a contact the owner controls (docs/setup.md).
- **The demo could be mistaken for the real menu.** The label, the banner on every page while a demo item exists, session-only storage and Reset.
- **Bundle size.** The demo engine is 140 KB, loaded only when `#demo` opens and not pre-cached.

## What we still need to check

NWS terms and rate guidance on the day of launch (full page fetch was blocked in the build session; see `knowledge/food-labeling-compliance/docs/other-ingredients-and-sensitivities.md` for what was checked), and the owner's choice of `weatherPicks` (the five picks are placeholders).

## Docs to update if approved

`docs/README.md` (add D13 to the table), `docs/03-architecture.md` (Function table), `docs/setup.md` (`NWS_USER_AGENT`), `docs/placeholders.md`. All done on this branch.
