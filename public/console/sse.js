// Incremental parser for the chat Function's Server-Sent Events (text, proposal, error, done).
// Chunks can split an event anywhere, so text is buffered until a blank line ends the event.
export function createSSEParser(onEvent) {
  let buf = "";
  const flush = (block) => {
    let event = "message", data = "";
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      else if (line.startsWith("data:")) data += line.slice(5).replace(/^ /, "");
    }
    if (!data) return;
    let parsed;
    try { parsed = JSON.parse(data); } catch { return; }
    onEvent(event, parsed);
  };
  return {
    push(text) {
      buf += text;
      let at;
      while ((at = buf.search(/\r?\n\r?\n/)) >= 0) {
        const block = buf.slice(0, at);
        buf = buf.slice(at).replace(/^\r?\n\r?\n/, "");
        flush(block);
      }
    },
    end() { if (buf.trim()) flush(buf); buf = ""; },
  };
}

// Read a fetch Response body as SSE.
export async function readSSE(res, onEvent) {
  const parser = createSSEParser(onEvent);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(dec.decode(value, { stream: true }));
  }
  parser.end();
}
