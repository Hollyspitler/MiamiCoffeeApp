// Example 1: turn a request's sub-tasks into parallel "waves". Everything in a wave is briefed in ONE turn;
// a wave starts only when the waves it depends on are done.
// Run: node knowledge/orchestrator/examples/01-plan-waves.mjs
import assert from "node:assert/strict";

const TEAM = new Set(["agent-builder", "software-architect", "netlify-engineer", "security-engineer", "frontend-engineer",
  "pwa-mobile-engineer", "agent-console-engineer", "menu-data-nutrition", "food-labeling-compliance",
  "ui-designer-apple-liquid-glass", "ux-designer-apple-hig", "qa-engineer", "coffee-business-advisor"]);

export function planWaves(tasks) {
  for (const t of tasks) {
    if (!TEAM.has(t.agent)) throw new Error(`unknown agent ${t.agent}`);
    for (const d of t.after ?? []) if (!tasks.some((x) => x.id === d)) throw new Error(`${t.id} depends on missing ${d}`);
  }
  const done = new Set(), waves = [];
  while (done.size < tasks.length) {
    const ready = tasks.filter((t) => !done.has(t.id) && (t.after ?? []).every((d) => done.has(d)));
    if (!ready.length) throw new Error("dependency cycle: " + tasks.filter((t) => !done.has(t.id)).map((t) => t.id).join(", "));
    waves.push(ready.map((t) => `${t.id} → ${t.agent}`));
    ready.forEach((t) => done.add(t.id));
  }
  return waves;
}

// Staff in the console: "Add an oat milk lavender latte at $5.75, 210 calories."
const tasks = [
  { id: "price-words", agent: "coffee-business-advisor" },                         // price check, EN/ES name and description
  { id: "operations", agent: "menu-data-nutrition" },                              // add_item operation, 16 oz estimate, schema check
  { id: "labeling", agent: "food-labeling-compliance", after: ["price-words", "operations"] }, // allergens, diet tags, Cal format
  { id: "fix", agent: "menu-data-nutrition", after: ["labeling"] },                // apply review fixes, re-validate
  { id: "test", agent: "qa-engineer", after: ["fix"] },                            // schema + display tests on the proposal
];
const waves = planWaves(tasks);
waves.forEach((w, i) => console.log(`Wave ${i + 1} (parallel): ${w.join(" | ")}`));
assert.deepEqual(waves.map((w) => w.length), [2, 1, 1, 1]);
assert.throws(() => planWaves([{ id: "a", agent: "qa-engineer", after: ["b"] }, { id: "b", agent: "qa-engineer", after: ["a"] }]), /cycle/);
assert.throws(() => planWaves([{ id: "a", agent: "barista-bot" }]), /unknown agent/);
console.log("OK: 5 tasks in 4 waves (first wave parallel); cycles and unknown agents rejected");
