# 0017. Class demo: live poll on Netlify Blobs (anonymous, one vote per device)

Date: 2026-12-10 · Status: **proposed** · Deciders: owner · Owner: Holly

**Recommendation:** accept for the presentation; the poll Function can be deleted afterwards. **Confidence:** High for a one-hour demo. **Decide by:** before presentation day.

## Context

For the class presentation the owner wants classmates to open the site on their phones and vote "Which new drink should we launch?", with results updating on the presenter screen.

## Options

| | A. Function + Blobs counters | B. Third-party poll tool | C. Hand count |
|---|---|---|---|
| Cost | $0 | free tier, new vendor | $0 |
| Real-time | Near real time (3 s polling) | yes | no |
| Personal data | none | vendor cookies | none |

## Decision (proposed)

Option A. `/api/poll`: `GET` returns the counts; `POST {option, voter}` records one vote per random device id (generated in `localStorage`, never tied to a person), only for the 4 known option ids, rate-limited (30 votes/minute per hashed bucket, 1 vote per device id), body ≤ 300 bytes. `POST /api/poll?reset=1` clears the counters and needs either a signed-in `super_admin` or the presenter code in the Netlify env var `POLL_PRESENTER_CODE` (never in the repo), compared in constant time. A device id is a vote lock, not an identity; clearing browser storage allows another vote, which is accepted for a class demo. The page falls back to a local-only vote and "offline" label when the Function is unreachable.

## Risks

- **Ballot stuffing:** possible by clearing storage or scripting; mitigated by the rate limit and the vote cap; acceptable for a demo, not for a real election.
- **Reset abuse:** needs super_admin or the presenter code; failed codes are rate-limited.

## What we still need to check

That the Netlify Free plan's Blobs and function limits cover the class size (a few hundred requests): see docs/03-architecture.md "Functions and limits".

## Docs to update if approved

`docs/demo.md` (done), `docs/setup.md` (`POLL_PRESENTER_CODE`).
