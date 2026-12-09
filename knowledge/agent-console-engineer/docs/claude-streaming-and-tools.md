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
  "name": "propose_menu_change",
  "description": "Propose a change to the Miami Coffee Shop Menu (data/menu.json and menu photos only). Nothing is committed until the owner approves. Use only when staff ask for a menu change. Code changes are not possible here.",
  "input_schema": {
    "type": "object",
    "properties": {
      "summary": { "type": "string", "description": "One-line commit summary, e.g. 'menu: add oat milk lavender latte'" },
      "operations": { "type": "array", "minItems": 1, "maxItems": 20, "items": {
        "type": "object",
        "properties": {
          "op": { "enum": ["add_item", "update_item", "remove_item", "set_price", "set_nutrition", "add_modifier_option", "add_image"] },
          "itemId": { "type": "string" }, "sizeId": { "type": "string" },
          "item": { "type": "object", "description": "Full item for add_item, matching menu.schema.json" },
          "changes": { "type": "object" }, "price": { "type": "number" },
          "values": { "type": "object" }, "nutritionSource": { "type": "object" },
          "groupId": { "type": "string" }, "option": { "type": "object" },
          "path": { "type": "string", "description": "public/images/menu/<name>.jpg|png|webp (add_image only)" }
        },
        "required": ["op"] } }
    },
    "required": ["summary", "operations"]
  }
}
```

- Claude responds with `stop_reason: "tool_use"` and a block `{"type":"tool_use","id":"toolu_…","name":"propose_menu_change","input":{…}}`.
- The normal loop sends back a `tool_result` (`tool_use_id`, `content`, optional `is_error: true`) in the next user message. **We end the turn at the proposal instead.** If staff keep chatting, send a `tool_result` saying "Proposal shown; waiting for owner approval; not committed" (or the validation error with `is_error: true`) so the conversation stays valid.
- Claude picks a tool from the request plus the tool's description, so write the description precisely. Add `"strict": true` to make calls always match the schema. Even so, validate every field server-side: the docs warn required parameters may be missing for ambiguous prompts.
- Never trust the input. The server applies the operations to `data/menu.json` at `baseSha`, validates the result against the menu JSON Schema, and checks every path against the D5 allowlist before signing anything (`examples/03-propose-and-sign.mjs`). Validation errors go back as a `tool_result` with `is_error: true` so the agent can fix them.

See `examples/01-sse-parser.mjs` and `examples/03-propose-and-sign.mjs`.
