---
name: streaming-ui
description: "Build the Agent Console chat view that reads server-sent events from /api/agents/chat, renders text safely as it streams, handles errors and timeouts, and announces updates politely to screen readers. Use for any change to how agent replies or proposals appear."
---

# Streaming chat UI

## Reading the stream

- `fetch('/api/agents/chat', { method: 'POST', credentials: 'same-origin', body })` → `res.body.getReader()` → decode with `TextDecoder` → split on blank lines into SSE events.
- Our events: `text` (append), `proposal` (show the diff card), `error` (show a message), `done`.
- Ignore unknown event types. Handle a dropped connection: keep the text so far and show "Reply cut off — try again or ask a narrower question."

## Rendering

- Append with `textContent` or `document.createTextNode`. **Never `innerHTML`.** If Markdown is rendered, use a strict sanitiser with no raw HTML.
- Disable Send while streaming. Show Stop (aborts with `AbortController`).

## Accessibility

- The message list is `role="log"` with `aria-live="polite"`. Announce "Agent is replying" once, not every token. Announce "Reply finished".
- Focus stays in the input. Don't move focus on each update.
- The proposal card is a labelled region with a heading, the file list, a `+`/`−` diff with screen-reader text, and buttons **Approve** and **Reject** (44 px targets).

## Approve flow

Approve opens a passphrase field (step-up). On submit it POSTs `{proposal, sig, passphrase}` to `/api/agents/approve`, then shows the commit link and "Deploying — check Netlify". On 409, say "Main changed since this proposal — ask the agent again."
