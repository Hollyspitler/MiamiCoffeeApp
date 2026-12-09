---
name: architecture-records
description: "Record architecture decisions (context, options, choice, consequences) in docs/decisions/ and check new work against them. Use when choosing a library, API pattern, caching rule, auth approach, schema change, file layout or anything that is expensive to change later."
---

# Architecture decision records

## File

`docs/decisions/NNNN-short-title.md`, numbered in order and never renumbered.

```markdown
# NNNN. <Title>
Date: YYYY-MM-DD · Status: proposed | accepted | superseded by NNNN
Deciders: <agents> + owner (if it changes cost, security, compliance or customers)

## Context
## Options considered (2–3, with trade-offs)
## Decision
## Consequences (good, bad, follow-ups)
## Links (docs/, official docs)
```

## Rules

- Owner decisions D1–D11 (`docs/README.md`) are ADRs 0001–0011 in `docs/decisions/` (D6 is marked superseded by D8–D10; D11 is proposed). Keep them in sync.
- Anything that adds a server, database, framework or paid service needs an ADR **and** an owner decision memo.
- A `data/menu.schema.json` change that breaks old menus (a new required field, a renamed enum) needs an ADR and a `schemaVersion` bump.
- Before building, check the work against accepted ADRs. If it conflicts, stop and hand off to `software-architect`.
- Supersede, don't edit: a changed decision gets a new ADR that links the old one.
