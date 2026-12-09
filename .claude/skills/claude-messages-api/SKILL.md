---
name: claude-messages-api
description: "Call the Claude Messages API from a Netlify Function with the official SDK: choose the model ID, system prompt, max_tokens, streaming events, tool use (propose_change) and stop reasons for the Agent Console. Use for anything about how agents talk to Claude in the deployed app."
---

# Claude Messages API (from a Function)

Check platform.claude.com/docs (Messages, models, streaming, tool use) before relying on IDs or fields.

## Call

- `POST /v1/messages` via `@anthropic-ai/sdk`. It reads `ANTHROPIC_API_KEY` and sets the required headers (`anthropic-version`, auth, content type).
- Body: `model`, `max_tokens` (≈ 1,500), `system`, `messages` (last ~20 turns), `stream: true`, `tools: [propose_change]`.
- Model map from agent frontmatter: `haiku` → `claude-haiku-5-5`, `sonnet` → `claude-sonnet-5-5`, `opus` → `claude-opus-5-5`, `fable` → `claude-fable-5-2`, `inherit`/missing → `CLAUDE_MODEL`. **Verify IDs and prices before shipping.**

## System prompt

The agent file body + a shared block (shop facts, decisions D1–D3, the editable-file allowlist) + "To change files, call `propose_change`. Never include secrets."

## Streaming

Events: `message_start` → per block `content_block_start` → `content_block_delta` (`text_delta` or tool-input JSON) → `content_block_stop` → `message_delta` (stop reason, usage) → `message_stop`. `ping` can appear anywhere. `error` (for example `overloaded_error`) can arrive mid-stream. Ignore unknown types.

## Tool use

`propose_change` input: `{ summary: string, files: [{ path: string, content: string }] }` (≤ 10 files, ≤ 200 KB). When `stop_reason` is `tool_use`, validate and sign the proposal (`proposal-review`, `secrets-and-sessions`). **Don't** send a tool result that executes anything, because nothing is committed until Approve.

## Rules

- Never call the API from the browser. Never log prompts or replies with personal data.
- Abort at about 55 s (Netlify cap 60 s) and tell the user.
