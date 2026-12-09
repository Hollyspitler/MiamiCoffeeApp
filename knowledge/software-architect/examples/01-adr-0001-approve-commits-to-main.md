# 0001. Agent Console "Approve" commits straight to main

Date: 2026-12-09 · Status: **accepted** · Deciders: owner (Holly), software-architect, security-engineer

## Context

Agents in the deployed Agent Console can propose file changes. The owner wants nothing committed before she clicks Approve, and the change live soon after. Netlify redeploys production on every push to `main` (continuous deployment). The site runs on the Netlify Free plan with no database.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. Approve commits straight to `main` | One click to live. No extra GitHub steps. Simple for a non-developer owner | No PR review on GitHub. A bad change goes live immediately |
| B. Approve opens a pull request, owner merges on GitHub | GitHub diff/review UI. Deploy preview per PR | Two places to click. Needs PR permissions on the token. Slower |
| C. Commit to a `staging` branch, promote later | Can check a branch deploy first | Extra branch to manage. Owner must remember to promote |

## Decision

**Option A.** Approve makes one atomic commit on `main` through the git trees → commits → refs API (non-force), which triggers the production deploy.

## Consequences

- Good: simplest flow, one commit per approved proposal, easy to revert.
- Bad: no second review on GitHub, so safety must live in the app:
  - server-side allowlist (content, HTML, CSS and docs only, no JS/Functions/config),
  - HMAC-signed proposal (exactly what was reviewed is what's committed),
  - `baseSha` check (409 if `main` moved),
  - a `super_admin` token with `aal2` (authenticator code, D11 proposed) at Approve; the shared passphrase was retired by D8–D10,
  - `proposal-review` by security, QA and business agents before Approve.
- Follow-ups: document rollback (Netlify "publish previous deploy" + `git revert`). Revisit if more than one person gets console access.

## Links

docs/README.md (D1) · docs/04-agent-console-and-security.md §4.3 · knowledge/agent-console-engineer/examples/02-approve-commit.mjs
