# 0003. Fine-grained GitHub token for Approve

Date: 2026-12-09 · Status: **accepted** · Deciders: owner, security-engineer, agent-console-engineer

## Context

Approve (0001) commits to `main` from a Netlify Function, so the server needs a GitHub credential.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| A. Fine-grained personal access token: this repo only, Contents read/write, no Workflows, 90-day expiry | Smallest blast radius. Easy for the owner to create and rotate | Expires every 90 days |
| B. Classic token | No expiry | Broad scopes across every repo |
| C. GitHub App | Best practice for teams | More setup than a single owner needs |

## Decision

**Option A.** `GITHUB_TOKEN` lives only in Netlify environment variables, read only by the Approve Function.

## Consequences

- A leaked token can push to this repo (and so deploy). That is why every commit needs a signed-in `super_admin` and a step-up (0010, 0011).
- Calendar reminder to rotate before 90 days.

## Links

docs/README.md (D3) · docs/04-agent-console-and-security.md (Fine-grained token)
