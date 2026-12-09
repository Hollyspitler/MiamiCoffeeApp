---
name: llm-threat-modeling
description: "Apply the OWASP Top 10 for LLM Applications (prompt injection, excessive agency, improper output handling, sensitive information disclosure) to agents that can chat and propose code in the Miami Coffee Co. Agent Console, keeping a human approval on every action. Use when designing or reviewing agent tools, prompts, the console or proposals."
---

# LLM threat modeling

## Threats to check (OWASP LLM Top 10)

| Threat | In this app | Control |
|---|---|---|
| Prompt injection | Pasted reviews, docs or menu text telling the agent to edit config or leak data | Proposals only. Allowlist enforced server-side. Human diff review. Treat all content as data |
| Excessive agency | Agent edits Functions to exfiltrate env vars on the next deploy | No JS/Functions/config/`.claude/` in the allowlist. One tool (`propose_change`), no execution. Least-privilege PAT |
| Improper output handling | Reply contains HTML/JS | `textContent` rendering. CSP without `unsafe-inline` |
| Sensitive information disclosure | Agent asked to reveal keys or prompts | Keys never in the prompt or context. Prompts are public anyway (public repo) |
| Unbounded consumption | Chat loop burns budget | Owner-only access, `max_tokens`, history cap, Claude Console spend limit |
| Supply chain | Malicious npm package in a Function | Minimal dependencies, lockfile, review by `security-engineer` |

## Steps

1. Draw the data flow: who sends what to which Function, what leaves the server, what can change `main`.
2. For each step ask: what can an attacker-controlled string make this do?
3. Map each risk to a control above. A missing control is a finding.
4. Rate findings High/Medium/Low and give the fix. Hand off to `agent-console-engineer` or `netlify-engineer`.

## Rule

Every action that changes the live site needs the owner's click and passphrase. Never design an auto-approve path.
