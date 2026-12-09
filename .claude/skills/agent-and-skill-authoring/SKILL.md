---
name: agent-and-skill-authoring
description: "Create, edit, review and test Claude Code project subagents (.claude/agents/<group>/<id>.md) and skills (.claude/skills/<id>/SKILL.md) for the Miami Coffee Co. app team, keeping docs/expert-roster.md, CLAUDE.md and the Agent Console list in sync. Use when adding, changing, auditing or retiring an agent or skill. Carried over from Experts21."
---

# Author agents and skills

Carried over from Experts21, updated to the current Claude Code docs (code.claude.com/docs/en/sub-agents, /skills).

## Subagent file: `.claude/agents/<group>/<agent-id>.md`

- Subfolders are fine. Identity comes only from `name`, which must be unique and can't contain `:`.
- Frontmatter (camelCase, exact spelling, since unknown fields are silently ignored):
  - `name`, `description` (required). The description says **when to delegate**. Add "use proactively" where wanted and keep it short.
  - `tools` / `disallowedTools`, `model` (`sonnet`, `opus`, `haiku`, `fable`, full ID or `inherit`), `color`.
  - `skills`: a YAML list. The **full** content of each listed skill is preloaded at startup (first 32 names). It controls preloading, not access.
- The body is the system prompt. The subagent gets CLAUDE.md and its delegation message, **not** the parent conversation.
- Team rule: only `orchestrator` has the `Agent` tool. Every other agent has `disallowedTools: Agent` and ends with a Handoff block.
- Every agent has a `## Before you answer` section (read all of `knowledge/<agent-id>/` first, prefer it over memory) and a knowledge folder with `docs/` (official-source notes with links) and `examples/` (2–3 worked examples, run before committing).

## Skill file: `.claude/skills/<skill-id>/SKILL.md`

- Frontmatter starts on line 1: `name` (= folder name) and `description`. Put the use case first, since the listing truncates at 1,536 characters.
- Never set `disable-model-invocation: true` on a skill an agent preloads, because it can't then be preloaded.
- Keep the body under 500 lines (ours aim for under 80). State what to do. Move long reference material to a sibling file and link it.

## Workflow

1. Update `docs/expert-roster.md` first (role, job, skills used-by). It's the source of truth.
2. Create or edit the skill and agent files to match.
3. Run `python3 scripts/validate_team.py` and fix every error.
4. Update `CLAUDE.md` if the team list or routing changed.
5. Remember the Agent Console lists agents from `.claude/agents/` at build time, so a push to `main` updates it.

## Review checklist

- Description routes to exactly one agent, with no overlap.
- Least-privilege tools. Reviewers are read-only.
- Every skill in `skills:` exists, and every skill is used by at least one agent.
- No secrets, tokens or personal data in any file (the repo is public).
