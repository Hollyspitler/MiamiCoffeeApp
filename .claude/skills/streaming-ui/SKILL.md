---
name: streaming-ui
description: "Build the Agent Console's streaming chat UI: read server-sent events (text, proposal, error, done), render text safely as it arrives, show the proposal card with item-level diff and validation report, poll background jobs, handle 429 and time-outs, and announce updates politely to screen readers. Use for chat, proposal and job-progress UI."
---

# Streaming chat UI

Source: `docs/04-agent-console-and-security.md`.

## Reading the stream

- `fetch('/api/agents/chat', { method: 'POST', credentials: 'same-origin', body })` → `res.body.getReader()` → `TextDecoder` → split on blank lines into SSE events.
- Our events: `text` (append), `proposal` (show the card), `error` (show a message), `done`. Ignore unknown types.
- Dropped connection: keep the text so far and show "Reply cut off — try again or ask a narrower question." A 429: "Too many messages — wait a minute."

## Rendering

- Append with `textContent` / `document.createTextNode`. **Never `innerHTML`.** Markdown only through a strict sanitiser with no raw HTML.
- Disable Send while streaming. Show Stop (`AbortController`).

## Proposal card

Summary · item-level diff ("+ Oat milk lavender latte $5.75 · 210 Cal") · raw JSON diff (collapsible) · green validation report · photo preview with EN/ES alt. A `super_admin` sees **Approve** (D11 proposed: asks for the authenticator code first if the session is only `aal1`) and **Reject**, both 44 px targets, Reject as easy as Approve. On 409: "The menu changed since this proposal — ask again."

## Background jobs

Show progress from `GET /api/agents/jobs/:id` every few seconds. A finished job can end in a proposal card.

## Accessibility

Message list `role="log"` + `aria-live="polite"`. Announce "Agent is replying" once and "Reply finished", not every token. Focus stays in the input. The diff uses `+`/`−` with screen-reader text, not colour alone.
