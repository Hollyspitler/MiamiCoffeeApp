// Example 2: lint agent and skill frontmatter for the mistakes Claude Code ignores silently:
// misspelled/unknown fields, wrong case, bad model values, ":" in names, skills that can't be preloaded,
// and a "## Your personality" section that the build (and the Agent Console) can't parse (D7).
// Run from the repo root: node knowledge/agent-builder/examples/02-lint-frontmatter.mjs
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const AGENT_FIELDS = new Set(["name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns", "skills",
  "mcpServers", "hooks", "memory", "background", "isolation", "effort", "color", "initialPrompt", "omitClaudeMd", "autoCompactWindow", "experimental"]);
// Our own agent fields: Claude Code ignores them, our build reads them. `console: true` = live Agent Console agent
// (scripts/build.mjs, owner decision 2026-12-10); only true or false is allowed.
const PROJECT_AGENT_FIELDS = new Set(["console"]);
const SKILL_FIELDS = new Set(["name", "description", "when_to_use", "argument-hint", "arguments", "disable-model-invocation", "user-invocable",
  "allowed-tools", "disallowed-tools", "model", "effort", "context", "agent", "background", "hooks", "paths", "shell", "license", "compatibility", "metadata"]);
const MODELS = /^(sonnet|opus|haiku|fable|inherit|claude-[a-z0-9-]+)$/;

export function frontmatter(text) {
  if (!text.startsWith("---\n")) return null;
  const head = text.slice(4, text.indexOf("\n---", 4));
  const keys = [...head.matchAll(/^([A-Za-z_][\w-]*):/gm)].map((m) => m[1]);
  const get = (k) => head.match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1]?.replace(/^"|"$/g, "") ?? "";
  const list = (k) => [...(head.split(new RegExp(`^${k}:\\s*$`, "m"))[1] ?? "").matchAll(/^\s+-\s+(\S+)/gm)].map((m) => m[1]);
  return { keys, get, list };
}

export function lintAgent(text, skillsOnDisk) {
  const fm = frontmatter(text); if (!fm) return ["frontmatter must start on line 1"];
  const p = [];
  for (const k of fm.keys) if (!AGENT_FIELDS.has(k) && !PROJECT_AGENT_FIELDS.has(k)) p.push(`unknown agent field "${k}" (silently ignored)`);
  if (fm.keys.includes("console") && !/^(true|false)$/.test(fm.get("console"))) p.push(`console must be true or false (got "${fm.get("console")}")`);
  if (!fm.get("name")) p.push("missing name"); if (fm.get("name").includes(":")) p.push("name can't contain ':'");
  if (!fm.get("description")) p.push("missing description");
  if (fm.get("model") && !MODELS.test(fm.get("model"))) p.push(`bad model "${fm.get("model")}"`);
  const skills = fm.list("skills");
  if (skills.length > 32) p.push("only the first 32 skills are preloaded");
  for (const s of skills) {
    if (!skillsOnDisk.has(s)) p.push(`skill "${s}" not found`);
    else if (skillsOnDisk.get(s).noPreload) p.push(`skill "${s}" has disable-model-invocation: true, can't preload`);
  }
  const body = text.slice(text.indexOf("\n---", 4) + 4);
  const sec = body.split(/^## Your personality\s*$/m)[1];
  if (!sec) p.push('missing "## Your personality" (D7)');
  else {
    const lines = sec.split(/^#{2,3} /m)[0].split("\n").filter((l) => l.startsWith("- **"));
    const labels = lines.map((l) => l.match(/^- \*\*([^*]+):\*\*/)?.[1]);
    if (labels.join("|") !== "Name|Voice|Working style") p.push(`personality needs exactly Name, Voice, Working style (got ${labels.join(", ") || "none"})`);
  }
  return p;
}

export function loadSkills(root) {
  const m = new Map(); const dir = join(root, ".claude/skills");
  if (!existsSync(dir)) return m;
  for (const s of readdirSync(dir)) {
    const f = join(dir, s, "SKILL.md"); if (!existsSync(f)) continue;
    const fm = frontmatter(readFileSync(f, "utf8"));
    const unknown = fm ? fm.keys.filter((k) => !SKILL_FIELDS.has(k)) : ["(no frontmatter)"];
    m.set(s, { noPreload: /^(true|yes|on|1)$/i.test(fm?.get("disable-model-invocation") ?? ""), unknown, name: fm?.get("name") });
  }
  return m;
}
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

// 1) Lint the real team in this repo
const root = process.cwd(); const skills = loadSkills(root); let problems = 0;
if (existsSync(join(root, ".claude/agents"))) {
  for (const f of walk(join(root, ".claude/agents")).filter((f) => f.endsWith(".md"))) {
    const p = lintAgent(readFileSync(f, "utf8"), skills); problems += p.length;
    if (p.length) console.log(f, p);
  }
  for (const [s, info] of skills) {
    if (info.unknown.length) { problems++; console.log(`skill ${s}: unknown fields ${info.unknown}`); }
    if (info.name && info.name !== s) { problems++; console.log(`skill ${s}: name "${info.name}" ≠ folder`); }
  }
  console.log(`Team lint: ${walk(join(root, ".claude/agents")).length} agent files, ${skills.size} skills, ${problems} problems`);
  assert.equal(problems, 0);
}

// 2) Show what it catches on a broken file
const broken = `---\nname: menu:helper\ndescription: helps\ndisallowed-tools: Agent\nModel: sonnet\nmodel: gpt-5\nconsole: yes\nskills:\n  - project-docs\n  - not-a-skill\n---\n## Your personality\n- **Name:** Pat\n- **Voice:** Chill\n`;
const found = lintAgent(broken, new Map([["project-docs", { noPreload: false }]]));
console.log(found.map((x) => " - " + x).join("\n"));
assert.equal(found.length, 7);
console.log("OK: real team is clean; typos like disallowed-tools/Model, bad model, console: yes, ':' in name, missing skills and an incomplete personality are caught");
