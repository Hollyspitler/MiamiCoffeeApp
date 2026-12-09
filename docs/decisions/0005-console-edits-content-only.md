# 0005. The console edits content only

Date: 2026-12-09 · Status: **accepted** · Deciders: owner, security-engineer, software-architect

## Context

Approve commits to `main` with no GitHub review (0001). A console that could change code could change its own security checks.

## Options considered

A. Content only: `data/menu.json` (via validated operations) and `public/images/menu/`. B. Any file, with review in the console. B lets a prompt-injected agent change JavaScript or Functions.

## Decision

**Option A.** Code changes go through Claude Code with review.

## Consequences

The server-side allowlist is the enforcement point. Auth code (0008–0011) can only change through reviewed commits.

## Links

docs/README.md (D5) · docs/04-agent-console-and-security.md (Editable paths)
