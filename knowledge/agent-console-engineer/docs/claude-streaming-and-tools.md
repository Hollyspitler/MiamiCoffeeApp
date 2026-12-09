# Claude streaming events and tool use

Sources (checked 2026-12-09):
- Streaming messages: https://platform.claude.com/docs/en/build-with-claude/streaming
- Tool use overview: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview

## Event flow (server-sent events)

1. `message_start`: a `Message` with empty `content`.
2. For each content block: `content_block_start` → any number of `content_block_delta` → `content_block_stop`. Each has an `index` matching its place in the final `content` array.
3. One or more `message_delta` (top-level changes such as `stop_reason`). `usage` counts here are **cumulative**.
4. `message_stop`.

Plus, anywhere:
- `ping`, any number of them.
- `error`, e.g. during high load:
  ```
  event: error
  data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}
  ```
  (normally an HTTP 529 when not streaming). With the SDK you don't get this event. The stream ends and your reading code gets an error instead.
- **New event types may be added. Handle unknown types gracefully** (ignore them).

## Delta shapes

```json
{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Hello"}}
{"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\"location\": \"San Fra"}}
```

For `tool_use` blocks the deltas are **partial JSON strings**. Concatenate them and parse once at `content_block_stop`. The final `tool_use.input` is always an object.

## Tool use

Define a client tool with `name`, `description` and `input_schema` (JSON Schema):

```json
{
  "name": "propose_change",
  "description": "Propose edits to allowlisted files in the Miami Coffee Co. app. Nothing is committed until the owner approves. Use only when the owner asks for a change.",
  "input_schema": {
    "type": "object",
    "properties": {
      "summary": { "type": "string", "description": "One-line commit summary, e.g. 'menu: add guava pastelito'" },
      "files": { "type": "array", "maxItems": 10, "items": {
        "type": "object",
        "properties": { "path": { "type": "string", "description": "Repo path, e.g. public/menu.json" },
                        "content": { "type": "string", "description": "Full new file content (UTF-8)" } },
        "required": ["path", "content"] } }
    },
    "required": ["summary", "files"]
  }
}
```

- Claude responds with `stop_reason: "tool_use"` and a block `{"type":"tool_use","id":"toolu_…","name":"propose_change","input":{…}}`.
- The normal loop sends back a `tool_result` (`tool_use_id`, `content`, optional `is_error: true`) in the next user message. **We end the turn at the proposal instead.** If the owner keeps chatting, send a `tool_result` saying "Proposal shown to owner; not committed" (or the validation error with `is_error: true`) so the conversation stays valid.
- Claude picks a tool from the request plus the tool's description, so write the description precisely. Add `"strict": true` to make calls always match the schema. Even so, validate every field server-side: the docs warn required parameters may be missing for ambiguous prompts.
- Never trust `input.path`. Check it against the allowlist (doc 04) before reading or signing anything.

See `examples/01-sse-parser.mjs` and `examples/03-propose-and-sign.mjs`.
