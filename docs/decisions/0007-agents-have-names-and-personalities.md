# 0007. Every agent has a name and personality

Date: 2026-12-09 · Status: **accepted** · Deciders: owner, agent-builder

## Context

The console lists the expert agents. The owner wants them to feel like a team, not a list of ids.

## Decision

Each agent file has a first name, a voice and a working style. The build parses them for `/api/agents` (never the prompts). A missing section fails the build.

## Consequences

`scripts/build.mjs` and `scripts/validate_team.py` enforce it. Unchanged by 0008–0011, except that `/api/agents` now needs a `super_admin` token.

## Links

docs/README.md (D7) · docs/04-agent-console-and-security.md §4.1 · docs/expert-roster.md
