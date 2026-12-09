// Example 2: read the "### Handoff" blocks experts return and decide the next briefs.
// Rules: experts never call each other; the orchestrator routes; max 3 rounds; blocking work first.
// Run: node knowledge/orchestrator/examples/02-handoff-router.mjs
import assert from "node:assert/strict";

export function parseHandoff(text, from) {
  const block = text.split(/^### Handoff\s*$/m)[1];
  if (!block) return { from, error: "no Handoff block" };
  const get = (k) => (block.match(new RegExp(`^- ${k}:\\s*(.+)$`, "m"))?.[1] ?? "").trim();
  const to = get("To").split(/→|->/).map((s) => s.trim()).filter((s) => s && s !== "orchestrator");
  return { from, to, why: get("Why"), inputs: get("Inputs"), blocking: /^yes/i.test(get("Blocking")) };
}

export function nextBriefs(handoffs, round, maxRounds = 3) {
  if (round >= maxRounds) return { stop: "max rounds reached: report open items to the owner", briefs: [] };
  const briefs = handoffs.filter((h) => !h.error).flatMap((h) =>
    h.to.flatMap((t) => t.split(/,| and /).map((a) => a.trim()).filter(Boolean))
      .map((agent) => ({ agent, from: h.from, task: h.why, inputs: h.inputs, blocking: h.blocking })));
  briefs.sort((a, b) => Number(b.blocking) - Number(a.blocking));
  return { stop: briefs.length ? null : "no handoffs left: write the final answer", briefs };
}

const outputs = {
  "frontend-engineer": `Built the Menu row for the guava latte.\n\n### Handoff\n- To: orchestrator → qa-engineer, security-engineer\n- Why: test the new row and review the CSS change\n- Inputs: public/index.html, public/styles.css\n- Blocking: yes`,
  "coffee-business-advisor": `Menu item ready.\n\n### Handoff\n- To: orchestrator\n- Why: nothing further\n- Inputs: menu.json diff\n- Blocking: no`,
  "ux-designer-apple-hig": `Copy table attached (no handoff section by mistake)`,
};
const handoffs = Object.entries(outputs).map(([from, text]) => parseHandoff(text, from));
assert.equal(handoffs[2].error, "no Handoff block");

const r1 = nextBriefs(handoffs, 1);
console.log(r1.briefs.map((b) => `brief ${b.agent} (from ${b.from}, blocking=${b.blocking}): ${b.task}`).join("\n"));
assert.deepEqual(r1.briefs.map((b) => b.agent), ["qa-engineer", "security-engineer"]); // both in ONE parallel turn
assert.equal(nextBriefs([], 2).stop, "no handoffs left: write the final answer");
assert.match(nextBriefs(handoffs, 3).stop, /max rounds/);
console.log("OK: two parallel review briefs routed; missing Handoff flagged; loop stops at 3 rounds");
