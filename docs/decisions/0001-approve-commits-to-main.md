# 0001. Agent Console "Approve" commits straight to main

Date: 2026-12-09 · Status: **accepted** · Deciders: owner, software-architect, security-engineer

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
- Bad: no second review on GitHub, so safety must live in the app: server-side allowlist, HMAC-signed proposal, `baseSha` check (409 if `main` moved), a step-up at Approve (was the owner passphrase under 0006; now 0010/0011), and `proposal-review` before Approve.
- Follow-ups: document rollback (Netlify "publish previous deploy" + `git revert`).

## Links

docs/README.md (D1) · docs/04-agent-console-and-security.md §4.3 · knowledge/software-architect/examples/01-adr-0001-approve-commits-to-main.md
