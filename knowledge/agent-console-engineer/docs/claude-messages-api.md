# Claude Messages API: request, response, models

Sources (checked 2026-12-09):
- Messages API reference: https://platform.claude.com/docs/en/api/messages
- Models overview: https://platform.claude.com/docs/en/models/overview
- API overview (headers): https://platform.claude.com/docs/en/api/overview

## Request

`POST https://api.anthropic.com/v1/messages`. The reference page is versioned **`2026-10-21`** (the `anthropic-version` header value). **Use the official SDK `@anthropic-ai/sdk`**: it reads `ANTHROPIC_API_KEY` from the environment and sets the auth, version and content-type headers for you, so we never hand-build them.

Minimal shape (assembled from the reference; the SDK sends the same thing):

```bash
curl https://api.anthropic.com/v1/messages \
  --header "x-api-key: $ANTHROPIC_API_KEY" \
  --header "anthropic-version: 2026-10-21" \
  --header "content-type: application/json" \
  --data '{"model":"claude-haiku-5-5","max_tokens":1024,
           "messages":[{"role":"user","content":"Hello, Claude"}]}'
```

Body fields we use:

| Field | Our value |
|---|---|
| `model` | From the agent's frontmatter (table below) |
| `max_tokens` | ~1,500 (keeps replies inside Netlify's 60 s) |
| `system` | Agent prompt body + shared shop/decision/allowlist block |
| `messages` | Alternating `user` / `assistant` turns, last ~20 |
| `stream` | `true` |
| `tools` | `[propose_menu_change]` (see claude-streaming-and-tools.md) |
| `tool_choice` | `{"type":"auto"}`. Options: `auto`, `any`, `{"type":"tool","name":...}`, `none`, each with optional `disable_parallel_tool_use` |
| `metadata.user_id` | Optional opaque id (≤ 512 chars, **no names, emails or phone numbers**) |

## Response

A `message` object whose `content` is an array of blocks (`text`, `tool_use`, …) plus `usage` token counts.

`stop_reason` values: `end_turn`, `max_tokens`, `stop_sequence`, **`tool_use`**, `pause_turn`, `refusal`, `model_context_window_exceeded`.

How the console reacts:

| stop_reason | Console behaviour |
|---|---|
| `end_turn` | Done |
| `tool_use` | A `propose_menu_change` call: apply operations, validate against the schema, sign, show the diff |
| `max_tokens` | Show "Reply was cut short — ask for less or continue" |
| `refusal` | Show the text, no proposal |
| others | Show a neutral "Couldn't finish — try again" |

## Models (from the models overview)

| Frontmatter `model` | API ID | Input / output per MTok | Notes |
|---|---|---|---|
| `haiku` | `claude-haiku-5-5` | from $0.10 / from $0.50 | High-volume, latency-sensitive tasks |
| `sonnet` | `claude-sonnet-5-5` | $2 / $10 | "Best combination of speed and intelligence" |
| `opus` | `claude-opus-5-5` | $4 / $20 | Anthropic: "start here for most workloads" |
| `fable` | `claude-fable-5-2` | $8 / $40 | Demanding reasoning, long-horizon agentic work |

All four list a 1M-token context window and 128K max output. `inherit` or missing → `process.env.CLAUDE_MODEL`. Recheck IDs and prices before every release, because they change.
