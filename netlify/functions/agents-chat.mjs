// POST /api/agents/chat (staff) body { agent, message, history: [{ role, text }], uploadIds?: [] }
// Streams Server-Sent Events: text {text} · proposal {proposal view} · error {message} · done {}.
// Stops itself at ~55 s (Netlify's streaming limit is 60 s). Rate-limited per IP.
import menuAtDeploy from "../../data/menu.json" with { type: "json" };
import Anthropic from "@anthropic-ai/sdk";
import { error, methodNotAllowed, readJson, handle, requireEnv, SECURITY_HEADERS } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { findAgent, systemPrompt, runAgent, cleanHistory } from "./_lib/claude.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal, proposalView } from "./_lib/proposals-store.mjs";
import { getUploadMeta, getUploadBytes } from "./_lib/uploads.mjs";

export const BUDGET_MS = 55_000;

export async function userContent(message, uploadIds = []) {
  const content = [];
  for (const id of uploadIds.slice(0, 3)) {
    const meta = await getUploadMeta(id);
    const bytes = meta && (await getUploadBytes(id));
    if (!meta || !bytes) continue;
    content.push({ type: "image", source: { type: "base64", media_type: meta.type, data: bytes.toString("base64") } });
    content.push({ type: "text", text: `[Staff uploaded the photo above: uploadId=${id}, ${meta.type}, ${meta.width}×${meta.height}px. Use this uploadId with add_image. Describe only what the photo shows in the alt text.]` });
  }
  content.push({ type: "text", text: message });
  return content;
}

export default handle("agents-chat", async (req) => {
  if (req.method !== "POST") return methodNotAllowed("POST");
  const { session, setCookie } = requireSession(req);
  const { SESSION_SECRET } = requireEnv("SESSION_SECRET", "ANTHROPIC_API_KEY");
  const body = await readJson(req, 512 * 1024);
  const agent = findAgent(body.agent);
  if (!agent) return error(400, "unknown agent");
  const message = String(body.message ?? "").trim();
  if (!message) return error(400, "message is empty");
  if (message.length > 8000) return error(413, "That message is too long. Paste a shorter part.");

  // The menu on main right now (falls back to the deployed menu if GitHub isn't set up yet).
  let base = { sha: null, text: null, menu: menuAtDeploy }, githubError = null;
  try { base = await currentMenu(); } catch (e) { githubError = e.message; }

  const messages = [...cleanHistory(body.history), { role: "user", content: await userContent(message, Array.isArray(body.uploadIds) ? body.uploadIds : []) }];
  // cleanHistory may end on a user turn; merge so roles alternate.
  if (messages.length > 1 && messages[messages.length - 2].role === "user") {
    const prev = messages.splice(messages.length - 2, 1)[0];
    messages[messages.length - 1].content.unshift({ type: "text", text: prev.content });
  }

  const enc = new TextEncoder();
  const ac = new AbortController();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event, data) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      const timer = setTimeout(() => ac.abort(new Error("budget")), BUDGET_MS);
      const t0 = Date.now();
      let proposals = 0;
      try {
        const result = await runAgent({
          agent, system: systemPrompt(agent, base.menu), messages, signal: ac.signal,
          onText: (text) => send("text", { text }),
          onTool: async (input) => {
            if (!base.sha) return { ok: false, content: `Proposals can't be made yet: ${githubError ?? "GitHub isn't set up"}. Tell staff to ask the owner to finish the console setup.` };
            const built = await buildProposal(input, {
              base: base.menu, baseText: base.text, baseSha: base.sha, agent: agent.name, requestedBy: session.name,
              getUpload: getUploadMeta, secret: SESSION_SECRET,
            });
            if (built.error) return { ok: false, content: built.error };
            await saveProposal(built);
            proposals++;
            send("proposal", proposalView({ ...built, status: "pending" }));
            return { ok: true, content: `Proposal ${built.proposal.id} is valid and shown to staff with a diff. It is waiting for the owner's approval; it is not live yet.${built.review.warnings.length ? ` Validator warnings: ${built.review.warnings.slice(0, 5).join("; ")}` : ""}` };
          },
        });
        if (result.stop === "refusal") send("error", { message: "The agent declined this request. Try rephrasing it." });
        else if (result.stop === "max_tokens") send("error", { message: "The answer was cut off. Ask for a shorter answer or a smaller change." });
        send("done", {});
      } catch (e) {
        if (ac.signal.aborted) send("error", { message: "The agent ran out of time. For long tasks, use Jobs." });
        else if (e instanceof Anthropic.RateLimitError) send("error", { message: "The AI service is busy. Wait a minute and try again." });
        else if (e instanceof Anthropic.AuthenticationError) send("error", { message: "The Claude API key isn't working. Ask the owner to check ANTHROPIC_API_KEY." });
        else if (e instanceof Anthropic.APIError) send("error", { message: `The AI service had a problem (${e.status ?? "network"}). Try again.` });
        else send("error", { message: "Something went wrong. Try again." });
        console.error(`[agents-chat] agent=${agent.name} failed: ${e?.name ?? "Error"}${e?.status ? ` status=${e.status}` : ""}`);
      } finally {
        clearTimeout(timer);
        console.log(`[agents-chat] agent=${agent.name} ms=${Date.now() - t0} proposals=${proposals}`);
        controller.close();
      }
    },
    cancel() { ac.abort(new Error("client left")); },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "Set-Cookie": setCookie, ...SECURITY_HEADERS },
  });
});

export const config = {
  path: "/api/agents/chat",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
