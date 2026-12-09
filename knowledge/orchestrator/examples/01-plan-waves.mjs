// Example 1: turn a request's sub-tasks into parallel "waves". Everything in a wave is briefed in ONE turn;
// a wave starts only when the waves it depends on are done.
// Run: node knowledge/orchestrator/examples/01-plan-waves.mjs
import assert from "node:assert/strict";

const TEAM = new Set(["agent-builder", "software-architect", "netlify-engineer", "security-engineer", "frontend-engineer",
  "pwa-mobile-engineer", "open-meteo-integration", "agent-console-engineer", "ui-designer-apple-liquid-glass",
  "ux-designer-apple-hig", "qa-engineer", "coffee-business-advisor"]);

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

// Owner: "Add a guava cold foam latte to the menu and make it a possible iced pick."
const tasks = [
  { id: "menu-item", agent: "coffee-business-advisor" },                       // name, price, tags, EN/ES
  { id: "copy", agent: "ux-designer-apple-hig" },                              // pick reason lines
  { id: "rules", agent: "open-meteo-integration", after: ["menu-item"] },      // featured/iced tag works with pickDrink
  { id: "build", agent: "frontend-engineer", after: ["menu-item", "copy"] },
  { id: "security", agent: "security-engineer", after: ["build"] },            // reviewer, runs with QA
  { id: "test", agent: "qa-engineer", after: ["build", "rules"] },
];
const waves = planWaves(tasks);
waves.forEach((w, i) => console.log(`Wave ${i + 1} (parallel): ${w.join(" | ")}`));
assert.deepEqual(waves.map((w) => w.length), [2, 2, 2]);
assert.throws(() => planWaves([{ id: "a", agent: "qa-engineer", after: ["b"] }, { id: "b", agent: "qa-engineer", after: ["a"] }]), /cycle/);
assert.throws(() => planWaves([{ id: "a", agent: "barista-bot" }]), /unknown agent/);
console.log("OK: 6 tasks in 3 waves of 2; cycles and unknown agents rejected");
