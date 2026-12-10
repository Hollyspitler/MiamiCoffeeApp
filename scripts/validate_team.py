#!/usr/bin/env python3
"""Check that docs/expert-roster.md, docs/agent-brains.md, .claude/agents, .claude/skills and knowledge/ agree,
that every agent has a valid personality (D7) and model, that exactly the 9 live console agents have
`console: true` and model sonnet, that no customer weather "drink pick" exists (D4), and that
weather appears only in specials-planner's scope (D12, proposed).

Run from the repo root:  python3 scripts/validate_team.py
Exits 1 and lists every problem if anything is out of sync.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors = []


def frontmatter(path):
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        errors.append(f"{path}: frontmatter must start on line 1")
        return {}, text
    head, body = text[4:].split("\n---\n", 1)
    data, key = {}, None
    for line in head.splitlines():
        m = re.match(r"^([A-Za-z][\w-]*):\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            data[key] = [] if val == "" else val.strip('"')
        elif line.startswith("  - ") and key:
            data[key].append(line[4:].strip())
    return data, body


# Roster: section 3 "Skills by agent" lists every agent and its skills.
roster = (ROOT / "docs/expert-roster.md").read_text(encoding="utf-8")
sec3 = roster.split("## 3. Skills by agent")[1].split("## 4.")[0]
want = {}
for line in sec3.splitlines():
    m = re.match(r"\|\s*`([a-z0-9-]+)`\s*\|[^|]*\|(.+)\|\s*$", line)
    if m:
        want[m.group(1)] = re.findall(r"`([a-z0-9-]+)`", m.group(2))
roster_skills = set(re.findall(r"^\|\s*\d+\s*\|\s*`([a-z0-9-]+)`", roster.split("## 2.")[1].split("## 3.")[0], re.M))

# Skills on disk
skills = {}
for f in sorted((ROOT / ".claude/skills").glob("*/SKILL.md")):
    fm, body = frontmatter(f)
    sid = f.parent.name
    skills[sid] = fm
    if fm.get("name") != sid:
        errors.append(f"{f}: name '{fm.get('name')}' must equal folder '{sid}'")
    if not fm.get("description"):
        errors.append(f"{f}: missing description")
    elif len(fm["description"]) > 1536:
        errors.append(f"{f}: description over 1,536 characters")
    if str(fm.get("disable-model-invocation", "")).lower() in ("true", "yes", "on", "1"):
        errors.append(f"{f}: disable-model-invocation blocks preloading into agents")
    if len(body.splitlines()) > 500:
        errors.append(f"{f}: body over 500 lines")
if set(skills) != roster_skills:
    errors.append(f"skills on disk vs roster differ: {sorted(set(skills) ^ roster_skills)}")

# Agents on disk
agents = {}
persona_names = {}
for f in sorted((ROOT / ".claude/agents").rglob("*.md")):
    fm, body = frontmatter(f)
    aid = fm.get("name")
    if not aid:
        errors.append(f"{f}: missing name")
        continue
    if aid in agents:
        errors.append(f"{f}: duplicate agent name {aid}")
    agents[aid] = fm
    if aid != f.stem:
        errors.append(f"{f}: file name should match name '{aid}'")
    if not fm.get("description"):
        errors.append(f"{f}: missing description")
    listed = fm.get("skills", [])
    for s in listed:
        if s not in skills:
            errors.append(f"{f}: skill '{s}' does not exist")
    if aid in want and sorted(listed) != sorted(want[aid]):
        errors.append(f"{f}: skills differ from roster: {sorted(set(listed) ^ set(want[aid]))}")
    tools = fm.get("tools", "")
    if aid == "orchestrator":
        if "Agent" not in tools:
            errors.append(f"{f}: orchestrator needs the Agent tool")
    else:
        if re.search(r"\bAgent\b", tools) or fm.get("disallowedTools") != "Agent":
            errors.append(f"{f}: only the orchestrator may spawn agents (set disallowedTools: Agent)")
        if "### Handoff" not in body:
            errors.append(f"{f}: missing a Handoff section")
    if "## Before you answer" not in body:
        errors.append(f"{f}: missing the 'Before you answer' section")
    elif "read **every** file" not in body or "prefer" not in body.split("## Before you answer")[1][:900]:
        errors.append(f"{f}: 'Before you answer' must say to read the whole knowledge folder first and prefer it over memory")
    if "D1–D11" not in body:
        errors.append(f"{f}: should point to the owner decisions D1–D11")
    # D7: exactly three personality lines, in this order, parsed by scripts/build.mjs for the console.
    m = re.search(r"^## Your personality\s*\n(.*?)(?=^#{1,3} |\Z)", body, re.M | re.S)
    if not m:
        errors.append(f"{f}: missing '## Your personality' (D7)")
    else:
        lines = [l for l in m.group(1).splitlines() if l.startswith("- ")]
        labels = [re.match(r"- \*\*([^*]+):\*\*\s*(.+)$", l) for l in lines]
        if len(lines) != 3 or not all(labels) or [x.group(1) for x in labels] != ["Name", "Voice", "Working style"]:
            errors.append(f"{f}: personality must be exactly three lines: Name, Voice, Working style")
        else:
            pname = labels[0].group(2).strip()
            if pname in persona_names:
                errors.append(f"{f}: name '{pname}' already used by {persona_names[pname]}")
            persona_names[pname] = aid
    kdir = ROOT / "knowledge" / aid
    for sub in ("docs", "examples"):
        if not any((kdir / sub).glob("*")):
            errors.append(f"knowledge/{aid}/{sub}/ is missing or empty")

for aid, pname in (("ui-designer-apple-liquid-glass", "Sable"), ("ux-designer-apple-hig", "Wren")):
    if persona_names.get(pname) != aid:
        errors.append(f"{aid} must keep the name {pname}")
roster_names = dict(re.findall(r"^\|\s*\d+\s*\|\s*`([a-z0-9-]+)`\s*\|\s*\*\*([^*]+)\*\*", roster, re.M))
for pname, aid in persona_names.items():
    if roster_names.get(aid) != pname:
        errors.append(f"{aid}: name '{pname}' differs from the roster ('{roster_names.get(aid)}')")
# docs/agent-brains.md: one row per agent with the same first name and model as its file (and as the roster).
brains_path = ROOT / "docs/agent-brains.md"
if not brains_path.exists():
    errors.append("docs/agent-brains.md is missing")
else:
    brains = {}
    for m in re.finditer(r"^\|\s*`([a-z0-9-]+)`\s*\|\s*\*\*([^*]+)\*\*\s*\|\s*([a-z0-9-]+)\s*\|", brains_path.read_text(encoding="utf-8"), re.M):
        if m.group(1) in brains:
            errors.append(f"docs/agent-brains.md: {m.group(1)} listed twice")
        brains[m.group(1)] = (m.group(2).strip(), m.group(3))
    if set(brains) != set(agents):
        errors.append(f"docs/agent-brains.md vs agents on disk differ: {sorted(set(brains) ^ set(agents))}")
    pname_by_agent = {aid: p for p, aid in persona_names.items()}
    for aid, (bname, bmodel) in brains.items():
        if aid not in agents:
            continue
        if bmodel != agents[aid].get("model"):
            errors.append(f"docs/agent-brains.md: {aid} model '{bmodel}' differs from its file ('{agents[aid].get('model')}')")
        if bname != pname_by_agent.get(aid):
            errors.append(f"docs/agent-brains.md: {aid} name '{bname}' differs from its file ('{pname_by_agent.get(aid)}')")
roster_models = dict(re.findall(r"^\|\s*\d+\s*\|\s*`([a-z0-9-]+)`\s*\|[^|]*\|[^|]*\|\s*([a-z0-9-]+)\s*\|", roster, re.M))
for aid, fm in agents.items():
    if fm.get("model") not in ("opus", "sonnet", "haiku"):
        errors.append(f"{aid}: model must be opus, sonnet or haiku (got '{fm.get('model')}')")
    elif roster_models.get(aid) != fm.get("model"):
        errors.append(f"{aid}: model '{fm.get('model')}' differs from the roster ('{roster_models.get(aid)}')")

# Live Agent Console agents (owner decision 2026-12-10): exactly these 9 have `console: true` and run on Sonnet.
# Every other agent is a developer agent in Claude Code: no `console: true`, never listed or runnable in the console.
LIVE_AGENTS = {"orchestrator", "menu-data-nutrition", "food-labeling-compliance", "customer-concierge", "specials-planner",
               "content-writer", "local-seo", "reviews-responder", "soldout-predictor"}
for aid, fm in agents.items():
    flag = fm.get("console")
    if flag not in (None, "true", "false"):
        errors.append(f"{aid}: console must be true or false (got '{flag}')")
    if aid in LIVE_AGENTS:
        if flag != "true":
            errors.append(f"{aid}: live console agent needs 'console: true'")
        if fm.get("model") != "sonnet":
            errors.append(f"{aid}: live console agent must use model sonnet (got '{fm.get('model')}')")
    elif flag == "true":
        errors.append(f"{aid}: developer agent must not have 'console: true' (only the 9 live agents do)")
missing_live = LIVE_AGENTS - set(agents)
if missing_live:
    errors.append(f"live console agents missing on disk: {sorted(missing_live)}")

orch = agents.get("orchestrator", {}).get("tools", "")
listed = set(re.findall(r"[a-z0-9-]+", (re.search(r"Agent\(([^)]*)\)", orch) or [None, ""])[1]))
if listed != set(want) - {"orchestrator"}:
    errors.append(f"orchestrator Agent(...) list differs from the roster: {sorted(listed ^ (set(want) - {'orchestrator'}))}")

# D4: the customer weather "drink pick" is gone for good: banned everywhere, including the customer site code.
# D12 (proposed, docs/decisions/0012-*): weather is allowed ONLY for specials-planner, which turns a forecast into
# owner-approved proposals. Its own files may mention weather; elsewhere a line may only if it names it.
# D13 (proposed 2026-12-10, docs/decisions/0013-*): the owner asked for live Miami weather on the Home page (NWS, no key).
# That reverses D4's removal and D12's "never in the customer site", so it is allowed ONLY in the files listed below
# (the Function, the pure pick logic, the Home widget and its strings/styles/tests) until the owner confirms D13.
DRINK_PICK = re.compile(r"drink[ -]?pick|pickDrink", re.I)
WEATHER = re.compile(r"weather|meteo", re.I)
WEATHER_OK_PATHS = (".claude/agents/growth/specials-planner.md", ".claude/skills/weather-aware-specials/", "knowledge/specials-planner/",
                    "docs/decisions/0012-", "docs/decisions/0013-",
                    # D13 (proposed): Home weather widget, Function and tests
                    "public/js/menu-core.js", "public/js/app.js", "public/js/site-strings.js", "public/styles.css", "public/js/demo-engine.js", "public/js/owner-engine.js", "public/data/menu.json")
WEATHER_OK_LINE = re.compile(r"specials-planner|weather-aware-specials|\bD12\b|\bD13\b|ADR 0013|api\.weather\.gov|\bNWS\b|Benny", re.I)
scan = [ROOT / "CLAUDE.md"] + [p for d in (".claude", "knowledge", "docs", "public", "src") for p in (ROOT / d).rglob("*")
        if p.is_file() and "node_modules" not in p.parts and "vendor" not in p.parts and p.suffix in {".md", ".mjs", ".js", ".json", ".html", ".css", ".toml"}]
for p in scan:
    rel = str(p.relative_to(ROOT))
    for n, line in enumerate(p.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
        if DRINK_PICK.search(line):
            errors.append(f"{rel}:{n}: weather drink pick (removed in D4): {line.strip()[:80]}")
        elif WEATHER.search(line) and not rel.startswith(WEATHER_OK_PATHS) and not WEATHER_OK_LINE.search(line):
            errors.append(f"{rel}:{n}: weather mention outside specials-planner (D4, D12): {line.strip()[:80]}")

if set(agents) != set(want):
    errors.append(f"agents on disk vs roster differ: {sorted(set(agents) ^ set(want))}")
for s in skills:
    if not any(s in a.get("skills", []) for a in agents.values()):
        errors.append(f"skill '{s}' is not used by any agent")

if errors:
    print("FAIL")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print(f"OK: {len(agents)} agents ({len(persona_names)} named, {len(LIVE_AGENTS)} live in the console on sonnet), {len(skills)} skills, roster, agent-brains, personalities, models and knowledge folders in sync, weather only in specials-planner (D12) and the Home widget files (D13, proposed)")
