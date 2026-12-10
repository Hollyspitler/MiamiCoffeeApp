---
name: agent-and-skill-authoring
description: "Create, edit, review and test Claude Code project subagents (.claude/agents/<group>/<id>.md) and skills (.claude/skills/<id>/SKILL.md) for the Miami Coffee Shop Menu team, including each agent's name and personality (D7), keeping docs/expert-roster.md, CLAUDE.md, knowledge folders and the Agent Console list in sync. Use when adding, changing, auditing or retiring an agent or skill. Carried over from Experts21."
---

# Author agents and skills

Carried over from Experts21, updated to the Claude Code docs (code.claude.com/docs/en/sub-agents, /skills).

## Subagent file: `.claude/agents/<group>/<agent-id>.md`

- Subfolders are fine. Identity comes only from `name`, which must be unique, equal the file name, and contain no `:`.
- Frontmatter (camelCase, exact spelling: **unknown fields are silently ignored**):
  - `name`, `description` (required). The description says **when to delegate**.
  - `tools` / `disallowedTools`, `model` (`sonnet`, `opus`, `haiku`, `fable`, full ID or `inherit`), `color`.
  - `skills`: a YAML list. The **full** content of each listed skill is preloaded at startup. It controls preloading, not access.
  - `console: true` (our own field; Claude Code ignores it, `scripts/build.mjs` reads it): the agent is a **live Agent Console agent**. Exactly 9 have it, all `model: sonnet` (owner decision 2026-12-10, checked by the validator). Leave it out for developer agents; any value other than `true`/`false` fails the build.
- The body is the system prompt. The subagent gets CLAUDE.md and its delegation message, **not** the parent conversation.

## Team rules (checked by `scripts/validate_team.py`)

- Only `orchestrator` has the `Agent` tool. Every other agent has `disallowedTools: Agent` and ends its work with a `### Handoff` block.
- Every agent has `## Before you answer` (read all of `knowledge/<agent-id>/` first, prefer it over memory).
- Every agent has `## Your personality` with **exactly three lines** (D7), parsed by the console build:
  ```markdown
  ## Your personality
  - **Name:** Naomi
  - **Voice:** Warm, quick, a little playful
  - **Working style:** Leads with the answer, then the details
  ```
  First names are unique. `ui-designer-apple-liquid-glass` is **Sable**, `ux-designer-apple-hig` is **Wren**.
- Every agent has `knowledge/<agent-id>/` with `README.md`, `docs/` (official-source notes, each with its link) and `examples/` (2–3 worked examples). Run every code example before committing (`cd knowledge && npm run examples`).

## Skill file: `.claude/skills/<skill-id>/SKILL.md`

- Frontmatter on line 1: `name` (= folder name) and `description`, use case first (listing truncates at 1,536 characters).
- Never set `disable-model-invocation: true` on a skill an agent preloads.
- Body under 500 lines (ours aim for under 80).

## Workflow

1. Update `docs/expert-roster.md` first (role, name, job, skills and who shares them). It's the source of truth.
   Also add or update the agent's row in `docs/agent-brains.md` (id, name, model `opus`/`sonnet`/`haiku`, why that model, voice, working style). The validator fails if the model or name differs from the agent file or the roster.
2. Create or edit the skill, agent and knowledge files to match. Update `orchestrator.md`'s `Agent(...)` list and team list.
3. Run `python3 scripts/validate_team.py` and fix every error.
4. Update `CLAUDE.md` if the team list or routing changed.
5. The console lists only `console: true` agents from `.claude/agents/` at build time (also `public/data/team.json`), so a push to `main` updates it. Adding or removing a live console agent is an owner decision: update the validator's `LIVE_AGENTS` and `tests/unit/functions.test.mjs` with it.

## Review checklist

- Description routes to exactly one agent. Least-privilege tools. Reviewers read-only.
- Every skill in `skills:` exists, and every skill is used by at least one agent.
- No secrets, tokens or personal data in any file (the repo is public).
