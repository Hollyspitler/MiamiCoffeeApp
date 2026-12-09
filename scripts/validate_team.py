#!/usr/bin/env python3
"""Check that docs/expert-roster.md, .claude/agents, .claude/skills and knowledge/ agree.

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
    kdir = ROOT / "knowledge" / aid
    for sub in ("docs", "examples"):
        if not any((kdir / sub).glob("*")):
            errors.append(f"knowledge/{aid}/{sub}/ is missing or empty")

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
print(f"OK: {len(agents)} agents, {len(skills)} skills, roster and knowledge folders in sync")
