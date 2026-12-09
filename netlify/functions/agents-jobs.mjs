// POST /api/agents/jobs (staff) body { id, agent, task } — a Background Function: the caller gets 202
// at once and the job runs up to 15 minutes. The console makes the job id (a UUID) and polls
// GET /api/agents/jobs/:id (agents-job-status.mjs). Progress and the result go to Blobs jobs/<id>.
// Idempotent: Netlify retries failed background runs, so a finished job is never run twice.
import menuAtDeploy from "../../data/menu.json" with { type: "json" };
import { readJson, requireEnv } from "./_lib/http.mjs";
import { requireSession } from "./_lib/session.mjs";
import { findAgent, systemPrompt, runAgent } from "./_lib/claude.mjs";
import { currentMenu } from "./_lib/github.mjs";
import { buildProposal } from "./_lib/proposal.mjs";
import { saveProposal } from "./_lib/proposals-store.mjs";
import { store } from "./_lib/stores.mjs";

export const JOB_BUDGET_MS = 14 * 60_000;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export async function runJob(req) {
  let session;
  try { ({ session } = requireSession(req)); } catch { console.log("[agents-jobs] refused: no session"); return; }
  const { SESSION_SECRET } = requireEnv("SESSION_SECRET", "ANTHROPIC_API_KEY");
  const body = await readJson(req, 64 * 1024).catch(() => ({}));
  const id = String(body.id ?? ""), agent = findAgent(body.agent), task = String(body.task ?? "").trim().slice(0, 8000);
  if (!ID.test(id) || !agent || !task) { console.log("[agents-jobs] refused: bad request"); return; }

  const jobs = store("jobs");
  const existing = await jobs.get(id, { type: "json" });
  if (existing && ["done", "error"].includes(existing.status)) return; // a retry of a finished job
  const state = { id, agent: agent.name, by: session.name, task: task.slice(0, 200), status: "running", progress: "Starting", proposals: [], startedAt: Date.now(), updatedAt: Date.now() };
  const save = (patch = {}) => jobs.setJSON(id, Object.assign(state, patch, { updatedAt: Date.now() }));
  await save();

  let base = { sha: null, text: null, menu: menuAtDeploy };
  try { base = await currentMenu(); } catch { /* proposals will explain that GitHub isn't set up */ }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(new Error("budget")), JOB_BUDGET_MS);
  let words = 0, lastSave = 0;
  try {
    const result = await runAgent({
      agent, system: systemPrompt(agent, base.menu), signal: ac.signal, maxTokens: 16000, effort: "high", maxRounds: 4,
      messages: [{ role: "user", content: `${task}\n\n(This is a background job: work through the whole task, then give a short summary.)` }],
      onText: (t) => {
        words += t.split(/\s+/).filter(Boolean).length;
        if (Date.now() - lastSave > 5000) { lastSave = Date.now(); save({ progress: `Writing (${words} words so far)` }).catch(() => {}); }
      },
      onTool: async (input) => {
        if (!base.sha) return { ok: false, content: "Proposals can't be made yet: GitHub isn't set up." };
        const built = await buildProposal(input, { base: base.menu, baseText: base.text, baseSha: base.sha, agent: agent.name, requestedBy: session.name, secret: SESSION_SECRET });
        if (built.error) return { ok: false, content: built.error };
        await saveProposal(built);
        state.proposals.push(built.proposal.id);
        await save({ progress: `Proposal ready (${state.proposals.length})` });
        return { ok: true, content: `Proposal ${built.proposal.id} is waiting for the owner's approval.` };
      },
    });
    await save({ status: "done", progress: "Finished", result: { text: result.text, stop: result.stop } });
  } catch (e) {
    await save({ status: "error", progress: "Stopped", error: ac.signal.aborted ? "The job ran out of time (15 minutes)." : "The job failed. Try again, or split it into smaller tasks." });
    console.error(`[agents-jobs] job=${id} failed: ${e?.name ?? "Error"}${e?.status ? ` status=${e.status}` : ""}`);
  } finally {
    clearTimeout(timer);
  }
  console.log(`[agents-jobs] job=${id} agent=${agent.name} status=${state.status} proposals=${state.proposals.length}`);
}

export default async (req) => {
  if (req.method === "POST") await runJob(req);
};

export const config = { path: "/api/agents/jobs", method: "POST", background: true };
