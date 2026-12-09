# Claude Code subagents: how the orchestrator runs the team

Source (checked 2026-12-09): Claude Code docs, Create custom subagents, https://code.claude.com/docs/en/sub-agents

## What a subagent gets

- Its own context window, its system prompt (the agent file body), its tools, and its preloaded skills (full content of each skill in `skills:`).
- **CLAUDE.md files are loaded** for normal subagents (the built-in Explore and Plan agents skip them).
- **It does NOT see your conversation history**, earlier skills or files you read. It works from **the delegation message you write**. So every brief must carry the owner's request, the facts, the decisions and the expected output. (A *fork* is the exception: it inherits the whole conversation.)
- Only its **final result** comes back to you. Its tool calls stay out of your context.

## Running experts in parallel

- Ask for independent work in separate subagents, all in the same turn. By default **at least 20 subagents can run at once** (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` changes it).
- Each subagent spends its own tokens, and detailed results come back into your context. Ask for short, structured returns.

## Nesting and our "handoffs through the orchestrator" rule

- By default subagents **can** spawn their own subagents, up to three layers below the main conversation (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `1` turns nesting off). Leaving `Agent` out of an agent's tools stops it from spawning.
- **Our team:** only `orchestrator` has `Agent`. Every expert has `disallowedTools: Agent`. Experts end with a `### Handoff` block, and **you** brief the next agent. That keeps one record of who did what and stops experts calling each other in loops.
- `tools: Agent(type1, type2)` restricts which subagent types can be spawned, **but only when the agent runs as the main thread** (`claude --agent orchestrator`). In a subagent definition the list in parentheses is ignored, though `Agent` still lets it spawn. That's why CLAUDE.md recommends `claude --agent orchestrator` for orchestrated sessions.

## How delegation is chosen

- Claude picks a subagent from its `description` and the task. "Use proactively" encourages automatic delegation.
- Keep descriptions short. Claude Code warns at startup if all custom subagent descriptions together exceed 15,000 tokens.
- Users can invoke an agent by name ("use the qa-engineer subagent"), by @-mention (`@agent-qa-engineer`), or for a whole session with `claude --agent <name>`.
