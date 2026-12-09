# Skill files: format, loading, limits

Source (checked 2026-12-09): Claude Code docs, Skills, https://code.claude.com/docs/en/skills

## Location

`.claude/skills/<skill-name>/SKILL.md` loads in sessions in this repo. Same-name precedence: enterprise > personal (`~/.claude/skills`) > project. Nested `<subdir>/.claude/skills/` load for sessions started below that folder. Plugin skills are namespaced `/plugin:skill`.

## SKILL.md

```yaml
---
name: my-skill
description: What this skill does and when to use it
---
Instructions…
```

- Frontmatter must start on **line 1**. If the YAML doesn't parse, the skill still loads, with **no fields set**.
- All fields are optional. `description` is recommended. `name` defaults to the folder name (we always set it equal).
- Useful fields: `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork` + `agent`, `paths`, `hooks`, `shell`.
- Unknown field names are ignored without an error, so check spelling. **Outside Claude Code** (claude.ai uploads, Skills API) only `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` are accepted, and other keys are a hard error.
- Names can't contain control or zero-width characters, `<`, `>`, or blanks other than single spaces. `anthropic-skills` names and the folder name `synced` are reserved.

## Invocation and loading

| Setting | User can invoke | Claude can invoke | In context |
|---|---|---|---|
| default | yes | yes | description always, full skill when invoked |
| `disable-model-invocation: true` | yes | no | full skill when invoked. **Can't be preloaded into subagents** |
| `user-invocable: false` | no | yes | description always |

- `description` + `when_to_use` are **truncated at 1,536 characters** in the listing, so put the key use case first.
- Once invoked, a skill stays in the conversation. After auto-compaction, the most recent invocation of each skill is re-attached (first 5,000 tokens each, 25,000 combined).
- A subagent's `skills:` field injects the full skill content at startup.

## Size

"Keep `SKILL.md` under 500 lines." Move reference material into sibling files and link them. Every loaded line is a recurring token cost, so state what to do rather than narrating. Our skills aim for under ~80 lines because agents preload many of them.
