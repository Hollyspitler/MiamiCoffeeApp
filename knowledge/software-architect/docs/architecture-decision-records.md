# Architecture decision records (ADRs)

Source (checked 2026-12-09): ADR GitHub organization, https://adr.github.io/

## Definitions (adr.github.io)

- An **Architectural Decision Record (ADR)** "captures a single AD and its rationale". It helps readers understand why a decision was made, its trade-offs and its consequences.
- An **Architecturally Significant Requirement (ASR)** is "a requirement that has a measurable effect on the architecture and quality of a software and/or hardware system". Our ASRs include: installable on iPhone and Android, works offline, owner-only console, nothing committed without Approve, Free-plan cost.

## Our conventions

- One decision per file: `docs/decisions/NNNN-kebab-title.md`, numbered in order and never renumbered.
- Sections: **Title · Date · Status** (proposed / accepted / superseded by NNNN) **· Deciders · Context · Options considered · Decision · Consequences · Links**.
- **Never rewrite an accepted ADR's decision.** Write a new ADR that supersedes it and mark the old one "superseded by NNNN". The history is the point.
- Owner decisions D1–D3 become ADRs 0001–0003 (see `examples/01-adr-0001-approve-commits-to-main.md`).
- Write an ADR when the choice is expensive to reverse: a dependency, an API contract, a caching rule, auth, storage, file layout, or anything touching an invariant in `platform-constraints.md`.
- Link the ADR from the doc it changes (docs/03 or docs/04), and from the commit message.
