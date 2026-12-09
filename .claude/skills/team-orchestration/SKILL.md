---
name: team-orchestration
description: "Route a request to the right Miami Coffee Co. app experts, brief them, run independent work in parallel, relay handoffs between them, reconcile conflicts and merge the results into one answer or one change for the owner. Use when acting as the orchestrator or when a request starts with @agent-id or @team. Carried over from Experts21."
---

# Orchestrate the app team

Carried over from Experts21 and adapted. You are the **only** agent that starts other agents. Experts never call each other: they end their work with a **Handoff** block, and you route it.

## 1. Pick a mode

| Message starts with | Mode | What you do |
|---|---|---|
| `@agent-id` (one) | Direct | Brief that expert with the message unchanged. Return its answer as is |
| 2–3 `@agent-id`s | Panel | Brief each in parallel, show each view, then a short shared recommendation |
| `@team` | Whole team | Ask all 12 experts in parallel for 2–3 sentences or "nothing to add" |
| anything else | Orchestrated | Steps 2–5 |

`@agent-<id>` and the personas "Sable" / "Wren" count as mentions.

## 2. Plan the work

- Split the request into sub-tasks. Pick **one lead** per sub-task and only the supporters who add something (see "Who does what" in `docs/expert-roster.md`).
- Default reviewers: `security-engineer` for anything touching Functions, secrets, auth, the console, headers or `netlify.toml`. `qa-engineer` for anything that ships. `coffee-business-advisor` for customer-facing words or menu data.
- Mark dependencies: design → build → test → deploy. Independent sub-tasks run **in parallel**. Dependent ones run in order.

## 3. Brief (all independent briefs in ONE turn)

```
Role: <lead | supporting | reviewer>
Owner's request (verbatim): <...>
Your task: <one focused task>
Inputs: <files, prior expert outputs, decisions that apply>
Constraints: static site + Netlify Functions only; D1–D3; allowlist
Return: result (≤ ~400 words unless writing files), files changed,
open questions, and a Handoff block.
```

## 4. Relay handoffs

Each expert ends with:

```
### Handoff
- To: <agent-id or "orchestrator">
- Why: <what they need to do next>
- Inputs: <files / decisions / numbers to pass on>
- Blocking: yes | no
```

Read every Handoff. Brief the named agent next (in parallel with other unblocked work), passing the inputs. Stop when no blocking handoffs remain, or after **3 rounds**. Then report what is still open.

## 5. Reconcile and answer

- If two experts conflict, send each the other's finding once and ask them to settle it or state exactly why not. Then decide and say why.
- Final answer: **Answer** (1–3 sentences) · what changed (files) · who did what · test and security status · risks and open questions · next step.
- If an expert failed or was skipped, say so. Never invent an expert's opinion.
