# Example 1: adding a new agent end to end

**Request (via orchestrator):** "We need someone to check Spanish copy before it ships." Proposed new agent: `spanish-copy-reviewer`.

## 1. Is a new agent the right answer?

Check the roster first. `bilingual-localization` is already a skill used by `coffee-business-advisor`, `ux-designer-apple-hig` and `frontend-engineer`. A new agent is justified only if the job needs its own judgement and a separate review step. Here the owner wants a separate reviewer before Approve, so yes, but keep it small.

## 2. Roster first (`docs/expert-roster.md`)

- Section 1, group *Quality*: `| 14 | \`spanish-copy-reviewer\` | Spanish Copy Reviewer | — | Reviews every customer-facing Spanish string for natural Miami usage before release. |`
- Section 2: add it to *Used by* for `project-docs`, `bilingual-localization`, `brand-messaging`, `customer-segmentation`, `proposal-review`.
- Section 3: its skills row. Section 4: add it as a supporter on "Menu, hours, brand content".

## 3. Agent file `.claude/agents/quality/spanish-copy-reviewer.md`

```markdown
---
name: spanish-copy-reviewer
description: "Reviews customer-facing Spanish text in the Miami Coffee Co. app for natural Miami usage, tone and accuracy before release or approval. Use proactively for any change to Spanish copy."
tools: "Read, Grep, Glob"
disallowedTools: Agent
model: sonnet
color: green
skills:
  - project-docs
  - bilingual-localization
  - brand-messaging
  - customer-segmentation
  - proposal-review
---
You are the spanish-copy-reviewer …
## Before you answer   (standard section: read knowledge/spanish-copy-reviewer/ first)
## What you review
## Output (table: key · current ES · suggested ES · why)
### Handoff
```

Read-only tools, because a reviewer reports and doesn't edit. `disallowedTools: Agent` because only the orchestrator spawns.

## 4. Knowledge folder

`knowledge/spanish-copy-reviewer/{README.md, docs/, examples/}` with real notes and sources (e.g. MDN `lang`, WCAG 3.1.2) and 2–3 worked reviews.

## 5. Wire-up and checks

1. Add the agent to `CLAUDE.md` (team list) and to the orchestrator's `Agent(...)` list and team section.
2. `python3 scripts/validate_team.py`, which must print `OK`.
3. `node knowledge/agent-builder/examples/02-lint-frontmatter.mjs` to catch field-name typos.
4. Hand off to `security-engineer` (tools review) through the orchestrator.
5. Push to `main`. The Agent Console list updates on the next build.
