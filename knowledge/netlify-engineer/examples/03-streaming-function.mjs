// Example 3: a streaming Function (ReadableStream body) that stops itself before Netlify's
// 60-second streaming limit, telling the client why.
// Run: node knowledge/netlify-engineer/examples/03-streaming-function.mjs
// (Uses a 300 ms budget instead of 55 s so it finishes quickly.)
import assert from "node:assert/strict";

export function streamingHandler({ budgetMs = 55_000, source }) {
  return async () => {
    const enc = new TextEncoder();
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(new Error("budget")), budgetMs);
    const body = new ReadableStream({
      async start(controller) {
        const send = (event, data) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        try {
          for await (const chunk of source(ac.signal)) send("text", { text: chunk });
          send("done", {});
        } catch {
          send("error", { message: "The agent ran out of time — try a narrower question." });
        } finally {
          clearTimeout(timer);
          controller.close();
        }
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff" } });
  };
}

const sleep = (ms, signal) => new Promise((ok, no) => {
  const t = setTimeout(ok, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); no(signal.reason); });
});
async function* fastSource(signal) { for (const w of ["Hola", " Miami", "!"]) { await sleep(10, signal); yield w; } }
async function* slowSource(signal) { for (let i = 0; ; i++) { await sleep(100, signal); yield `chunk${i} `; } }

const read = async (res) => new TextDecoder().decode(new Uint8Array(await res.arrayBuffer()));

let out = await read(await streamingHandler({ budgetMs: 300, source: fastSource })());
assert.match(out, /event: text\ndata: {"text":"Hola"}/);
assert.match(out, /event: done/);

out = await read(await streamingHandler({ budgetMs: 300, source: slowSource })());
assert.match(out, /event: error\ndata: {"message":"The agent ran out of time/);
assert.ok((out.match(/event: text/g) ?? []).length >= 1);
console.log("OK: fast stream completes with 'done'; slow stream is cut at the budget with a clear error event");
