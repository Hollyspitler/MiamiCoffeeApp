// Run every runnable example in knowledge/*/examples and report pass/fail.
// Usage (from knowledge/): npm install && npm run examples        (add --e2e to also run the Playwright suite)
import { readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const results = [];
for (const agent of readdirSync(here).filter((d) => statSync(join(here, d)).isDirectory() && d !== "node_modules")) {
  const ex = join(here, agent, "examples");
  let files = [];
  try { files = readdirSync(ex).filter((f) => f.endsWith(".mjs")).sort(); } catch { continue; }
  for (const f of files) {
    const args = f.endsWith(".test.mjs") ? ["--test", join(ex, f)] : [join(ex, f)];
    const r = spawnSync(process.execPath, args, { cwd: repo, encoding: "utf8", env: { ...process.env, NODE_PATH: join(here, "node_modules") } });
    results.push({ name: `${agent}/examples/${f}`, ok: r.status === 0, out: (r.stdout + r.stderr).trim().split("\n").slice(-2).join(" | ") });
  }
}
if (process.argv.includes("--e2e")) {
  const r = spawnSync("npx", ["playwright", "test", "--config", "playwright.config.mjs"], { cwd: join(here, "qa-engineer/examples/e2e"), encoding: "utf8" });
  results.push({ name: "qa-engineer/examples/e2e (Playwright)", ok: r.status === 0, out: (r.stdout + r.stderr).trim().split("\n").slice(-1)[0] });
}
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : "\n      " + r.out}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} examples passed`);
process.exit(failed ? 1 : 0);
