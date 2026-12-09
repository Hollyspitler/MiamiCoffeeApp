# Orchestration patterns (Anthropic)

Source (checked 2026-12-09): Anthropic, Building effective agents, https://www.anthropic.com/engineering/building-effective-agents

| Pattern | Anthropic's description | When to use | Our use |
|---|---|---|---|
| Prompt chaining | A task split into a sequence of steps, each building on the last | Fixed, cleanly decomposable subtasks | design → build → test → deploy order |
| Routing | Classify the input and send it to a specialised follow-up | Distinct categories better handled separately | `@agent-id` → straight to that expert. CLAUDE.md routing |
| Parallelization: sectioning | Independent subtasks run in parallel, results aggregated | Subtasks that can run side by side for speed | Briefing Wren, Sable and the advisor together on one screen |
| Parallelization: voting | Same task run several times for diverse outputs | Need for confidence or variety | Optional: two copy options from Wren and the advisor |
| **Orchestrator-workers** | A central model breaks tasks down dynamically, delegates to workers and synthesizes | Complex tasks where the subtasks can't be predicted | **This agent's core job** |
| Evaluator-optimizer | One model generates, another evaluates and gives feedback in a loop | Clear evaluation criteria, measurable gain from iteration | Builder → `security-engineer` / `qa-engineer` review → fix (max 3 rounds) |

## Advice we follow

- **Simplicity first.** Anthropic recommends adding multi-step agent systems only when simpler solutions fall short. A one-expert question goes to one expert. Don't convene a panel.
- **Tools are an interface.** Design the agent-computer interface with thorough tool documentation and testing. For us that means clear briefs, a strict Handoff format, and the `propose_menu_change` operations schema.

## Picking a pattern for a request

1. One area, one expert? → **Routing** (Direct mode).
2. Several independent parts? → **Sectioning** in parallel, then merge.
3. Parts depend on each other? → **Chain** them in dependency order (`examples/01-plan-waves.mjs`).
4. Output must meet a bar? → **Evaluator-optimizer** with a reviewer, at most 3 rounds.
5. Unclear what's needed? → **Orchestrator-workers**: plan, delegate, re-plan from handoffs.
