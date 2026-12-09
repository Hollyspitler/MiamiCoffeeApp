# 0002. Netlify Free plan

Date: 2026-12-09 · Status: **accepted** · Deciders: owner, software-architect, netlify-engineer

## Context

The app is a static PWA plus a few Netlify Functions. The owner wants no monthly platform bill while the menu app is new.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. Free plan | No cost. Functions, background Functions and code-based rate limits are available | No env-var scopes (the build sees every secret). Only 2 code-based rate-limit rules. Header-based basic auth not available |
| B. Pro plan | Env-var scopes, more rate-limit rules | Monthly cost the owner doesn't want yet |

## Decision

**Option A.** Design within the Free plan's limits.

## Consequences

- Secrets reach the build, so `scripts/build.mjs` must never print `process.env` and must stay our own code.
- Two rate-limit rules must be spent on the most abusable endpoints (docs/03).
- Revisit if Blobs or Image CDN turn out to be metered on Free.

## Links

docs/README.md (D2) · docs/03-architecture.md · knowledge/software-architect/docs/platform-constraints.md
