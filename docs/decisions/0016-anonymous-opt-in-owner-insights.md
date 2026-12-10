# 0016. Anonymous, opt-in owner insights (counts only, default OFF)

Date: 2026-12-10 · Status: **proposed** · Deciders: owner · Owner: Holly

**Recommendation:** ship the code, **default OFF**; turn it on only when the owner decides. **Confidence:** Medium. **Decide by:** before enabling `INSIGHTS_ENABLED`.

## Context

The site promises that Allergy Safe Mode choices "never leave your device". Owners would like to know which allergen filters and searches are popular, to plan the menu. This **changes the "nothing is sent" promise** if turned on, so it is opt-in twice: the owner enables it, and each visitor chooses to share.

## Options

| | A. Counts-only Function + Blobs, double opt-in | B. Third-party analytics | C. On-device demo data only |
|---|---|---|---|
| Monthly cost | $0 (Netlify Free, Blobs) | Usually free tier, new vendor, cookies | $0 |
| Privacy | Counts only: no id, no IP stored, no text beyond a fixed list | Vendor sees visitors | none leaves the device |
| Promise "nothing is sent" | Broken only for visitors who opt in | Broken | Kept |

## Decision (proposed)

Option A, off by default. `POST /api/insights` accepts only `{ type: "filter", key: <one of the 25 allergen/sensitivity ids> }` or `{ type: "search", key: <one of a fixed list of 20 menu terms> }` (anything else is rejected, so no free text is ever stored), increments a counter in Netlify Blobs (`insights`), rate-limits by a hashed, rotating bucket (no IP stored), and returns 204. `GET /api/insights` (`super_admin` only) returns the counts. The Function returns 404 unless the Netlify env var `INSIGHTS_ENABLED=1`. The browser sends nothing unless the visitor ticks "Share anonymous counts" (stored in `localStorage`, default unticked). When the owner has not enabled it, the owner's insights page shows clearly labelled **demo data** computed on the device.

## Risks

- **Re-identification:** counts only, no timestamps finer than a day, no IP, no user agent.
- **Promise change:** the Allergy Safe Mode copy keeps saying what is true: "nothing is sent unless you choose to share anonymous counts".

## What we still need to check

A Florida attorney's view on whether a privacy notice is needed once enabled (planning guidance, not legal advice).

## Docs to update if approved

`docs/setup.md`, privacy wording in `public/js/site-strings.js`.
