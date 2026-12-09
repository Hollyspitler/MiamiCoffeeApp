# Subagent files: locations, frontmatter, skills preloading

Source (checked 2026-12-09): Claude Code docs, Create custom subagents, https://code.claude.com/docs/en/sub-agents

## Where they live (priority when names collide)

| Location | Scope | Priority |
|---|---|---|
| Managed settings | Organization | 1 (highest) |
| `--agents` CLI flag | Session | 2 |
| **`.claude/agents/`** | **This project** (ours) | 3 |
| `~/.claude/agents/` | All your projects | 4 |
| Plugin `agents/` | Where enabled | 5 |

Project and user folders are **scanned recursively**, so subfolders like `.claude/agents/build/` are fine. **Identity comes only from `name`.** Names must be unique, and `/doctor` reports duplicates.

## Frontmatter

Only `name` and `description` are required. **Field names are case-sensitive camelCase, and unknown fields are silently ignored**, so a typo like `disallowed-tools` does nothing. That's why `examples/02-lint-frontmatter.mjs` exists.

| Field | Notes |
|---|---|
| `name` | Unique, ≤ 256 chars, no `:` |
| `description` | When Claude should delegate here. Add "use proactively" to encourage auto-delegation. Keep it short (all descriptions together > 15,000 tokens triggers a warning) |
| `tools` / `disallowedTools` | Comma-separated string or YAML list. `Agent(a, b)` limits spawnable types **only when run as the main thread** (`claude --agent`) |
| `model` | `sonnet`, `opus`, `haiku`, `fable`, a full model ID, or `inherit` |
| `permissionMode` | `default`, `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan` |
| `maxTurns` | Max agentic turns |
| `skills` | YAML list of skills **preloaded at startup: full content, not just the description**, up to the first 32 distinct names. It controls preloading, not access. Missing skills are skipped with a debug-log warning. Skills with `disable-model-invocation: true` can't be preloaded |
| `mcpServers`, `hooks`, `memory` (`user`/`project`/`local`) | Optional |
| `background`, `isolation`, `effort`, `color`, `initialPrompt`, `omitClaudeMd`, `autoCompactWindow`, `experimental` | Other controls |

The **body** after the frontmatter is the system prompt.

## Runtime facts that shape how we write agents

- A subagent gets CLAUDE.md and the delegation message, **not** the parent conversation. So each agent's body must say how to start: read the knowledge folder, the docs, the decisions.
- Subagents can spawn subagents (3 layers by default) unless `Agent` is removed. **Team rule:** only `orchestrator` keeps `Agent`. Everyone else has `disallowedTools: Agent` and ends with `### Handoff`.
- Docs example:
  ```markdown
  ---
  name: code-reviewer
  description: Reviews code for quality and best practices
  tools: Read, Glob, Grep
  model: sonnet
  ---
  You are a code reviewer. When invoked, analyze the code and provide specific, actionable feedback…
  ```
