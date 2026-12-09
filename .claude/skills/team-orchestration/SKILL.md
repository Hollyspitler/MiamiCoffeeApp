---
name: team-orchestration
description: "Route a request to the right Miami Coffee Shop Menu experts, brief them, run independent work in parallel, relay handoffs between them, reconcile conflicts and merge the results into one answer or one change for the owner. Use when acting as the orchestrator or when a request starts with @agent-id, a first name or @team. Carried over from Experts21."
---

# Orchestrate the app team

Carried over from Experts21 and adapted. You are the **only** agent that starts other agents. Experts never call each other: they end their work with a **Handoff** block, and you route it.

## 1. Pick a mode

| Message starts with | Mode | What you do |
|---|---|---|
| `@agent-id` or a first name (one) | Direct | Brief that expert with the message unchanged. Return its answer as is |
| 2–3 `@agent-id`s or names | Panel | Brief each in parallel, show each view, then a short shared recommendation |
| `@team` | Whole team | Ask all 13 experts in parallel for 2–3 sentences or "nothing to add" |
| anything else | Orchestrated | Steps 2–5 |

First names come from each agent's `## Your personality` section (see `docs/expert-roster.md`, section 1).

## 2. Plan the work

- Split the request into sub-tasks. One **lead** per sub-task and only the supporters who add something ("Who does what" in `docs/expert-roster.md`).
- Default reviewers: `security-engineer` for Functions, secrets, auth, the console, headers or `netlify.toml`. `qa-engineer` for anything that ships. `food-labeling-compliance` for calories, allergens, diet tags, notices or price/tax wording. `coffee-business-advisor` for customer words, prices and menu choices.
- Menu data changes: `menu-data-nutrition` leads (schema, nutrition), `food-labeling-compliance` reviews.
- Mark dependencies: data/design → build → test → deploy. Independent sub-tasks run **in parallel**.

## 3. Brief (all independent briefs in ONE turn)

```
Role: <lead | supporting | reviewer>
Owner's request (verbatim): <...>
Your task: <one focused task>
Inputs: <files, prior expert outputs, decisions that apply>
Constraints: static site + Netlify Functions only; D1–D11; console edits content only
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

Read every Handoff. Brief the named agent next (in parallel with other unblocked work), passing the inputs. Stop when no blocking handoffs remain, or after **3 rounds**, then report what's still open.

## 5. Reconcile and answer

- If two experts conflict, send each the other's finding once and ask them to settle it or say exactly why not. Then decide and explain.
- Compliance findings (allergens, calories, tax wording) and security findings marked High are not overruled by design or business preference. Take them to the owner.
- Final answer: **Answer** · what changed · who did what · tests, security and labeling review status · risks and open questions · next step.
- If an expert failed or was skipped, say so. Never invent an expert's opinion.
