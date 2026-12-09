// Example 1: parse Claude's server-sent events, collecting text and a streamed tool call.
// Run: node knowledge/agent-console-engineer/examples/01-sse-parser.mjs
// The text stream below is the raw SSE example from the streaming docs; the tool stream uses
// the documented input_json_delta shape. Facts: docs/claude-streaming-and-tools.md
import assert from "node:assert/strict";

export function* parseSSE(raw) {
  for (const chunk of raw.split(/\r?\n\r?\n/)) {
    let event = "message", data = "";
    for (const line of chunk.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data += line.slice(5).trim();
    }
    if (data) yield { event, data: JSON.parse(data) };
  }
}

export function collect(raw) {
  const out = { text: "", tools: [], stopReason: null, error: null, ignored: [] };
  const partial = {}; // index -> {name, id, json}
  for (const { data } of parseSSE(raw)) {
    switch (data.type) {
      case "content_block_start":
        if (data.content_block.type === "tool_use")
          partial[data.index] = { id: data.content_block.id, name: data.content_block.name, json: "" };
        break;
      case "content_block_delta":
        if (data.delta.type === "text_delta") out.text += data.delta.text;
        else if (data.delta.type === "input_json_delta") partial[data.index].json += data.delta.partial_json;
        break;
      case "content_block_stop":
        if (partial[data.index]) {
          const p = partial[data.index];
          out.tools.push({ id: p.id, name: p.name, input: JSON.parse(p.json || "{}") });
          delete partial[data.index];
        }
        break;
      case "message_delta": out.stopReason = data.delta.stop_reason; break;
      case "error": out.error = data.error; break;
      case "message_start": case "message_stop": case "ping": break;
      default: out.ignored.push(data.type); // unknown types: ignore gracefully
    }
  }
  return out;
}

const textStream = `event: message_start
data: {"type": "message_start", "message": {"id": "msg_1", "type": "message", "role": "assistant", "content": [], "model": "claude-opus-5-5", "stop_reason": null, "stop_sequence": null, "usage": {"input_tokens": 25, "output_tokens": 1}}}

event: content_block_start
data: {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}}

event: ping
data: {"type": "ping"}

event: content_block_delta
data: {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "Hello"}}

event: content_block_delta
data: {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": "!"}}

event: content_block_stop
data: {"type": "content_block_stop", "index": 0}

event: message_delta
data: {"type": "message_delta", "delta": {"stop_reason": "end_turn", "stop_sequence": null}, "usage": {"output_tokens": 15}}

event: message_stop
data: {"type": "message_stop"}`;

let r = collect(textStream);
assert.equal(r.text, "Hello!");
assert.equal(r.stopReason, "end_turn");

const toolStream = `event: content_block_start
data: {"type":"content_block_start","index":1,"content_block":{"type":"tool_use","id":"toolu_01","name":"propose_menu_change","input":{}}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":"{\\"summary\\": \\"Add lavender"}}

event: content_block_delta
data: {"type":"content_block_delta","index":1,"delta":{"type":"input_json_delta","partial_json":" latte\\", \\"operations\\": []}"}}

event: some_future_event
data: {"type":"some_future_event"}

event: content_block_stop
data: {"type":"content_block_stop","index":1}

event: message_delta
data: {"type":"message_delta","delta":{"stop_reason":"tool_use","stop_sequence":null},"usage":{"output_tokens":40}}

event: error
data: {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`;

r = collect(toolStream);
assert.deepEqual(r.tools, [{ id: "toolu_01", name: "propose_menu_change", input: { summary: "Add lavender latte", operations: [] } }]);
assert.equal(r.stopReason, "tool_use");
assert.equal(r.error.type, "overloaded_error");
assert.deepEqual(r.ignored, ["some_future_event"]);
console.log("OK: text assembled, partial tool JSON joined, ping/unknown/error handled");
