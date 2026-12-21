#!/usr/bin/env python3
"""Real inventory of the skills the spec names (section 20.1): which ones exist on disk.

Scans for SKILL.md files, matches them against the spec's list and writes
docs/governance/skills-inventory.json. A skill counts as DISCOVERED only when a
SKILL.md with that directory name is on disk; otherwise it is NOT_FOUND.
MCP servers and agents cannot be detected from disk; their observed status is
kept by hand in docs/governance/TOOLCHAIN-REGISTRY.json.
"""

from __future__ import annotations

import datetime as dt
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "governance" / "skills-inventory.json"

# Section 20.1 names, grouped as in the spec. Aliases cover renamed packages.
SPEC_SKILLS: dict[str, list[str]] = {
    "brainstorming": ["brainstorming"],
    "writing-plans": ["writing-plans"],
    "executing-plans": ["executing-plans"],
    "test-driven-development": ["test-driven-development"],
    "systematic-debugging": ["systematic-debugging"],
    "verification-before-completion": ["verification-before-completion"],
    "karpathy-guidelines": ["karpathy-guidelines"],
    "impeccable": ["impeccable"],
    "taste-skill": ["taste-skill", "taste"],
    "frontend-design": ["frontend-design"],
    "hallmark": ["hallmark"],
    "web-design-guidelines": ["web-design-guidelines"],
    "composition-patterns": ["vercel-composition-patterns", "composition-patterns"],
    "react-best-practices": ["vercel-react-best-practices", "react-best-practices"],
    "react-view-transitions": ["vercel-react-view-transitions", "react-view-transitions"],
    "motion-ai-kit (free)": ["motion", "motion-animate", "motion-upgrade"],
    "emil-design-eng": ["emil-design-eng"],
    "animate (emil)": ["emil-animate", "animate"],
    "review-animations (emil)": ["review-animations", "improve-animations"],
    "educational-motion-review": ["educational-motion-review"],
    "shadcn": ["shadcn"],
    "ascend-arabic-rtl": ["ascend-arabic-rtl"],
    "arabic-ux-microcopy": ["arabic-ux-microcopy"],
    "figma-use": ["figma-use"],
    "figma-generate-design": ["figma-generate-design"],
    "figma-generate-library": ["figma-generate-library"],
    "figma-design-to-code": ["figma-design-to-code"],
    "figma-implement-motion": ["figma-implement-motion"],
    "figma-code-connect": ["figma-code-connect"],
    "figma-3d-transforms": ["figma-3d-transforms"],
    "figma-shaders": ["figma-shaders"],
    "threejs-skills": ["threejs", "threejs-fundamentals", "three-js"],
    "ascend-master-orchestrator": ["ascend-master-orchestrator"],
    "ascend-project-guard": ["ascend-project-guard"],
    "ascend-architecture": ["ascend-architecture"],
    "ascend-zero-cost-guard": ["ascend-zero-cost-guard"],
    "ascend-quality-gates": ["ascend-quality-gates"],
    "ascend-security-baseline": ["ascend-security-baseline"],
    "ascend-pwa": ["ascend-pwa"],
    "ascend-design-system-patterns": ["ascend-design-system-patterns"],
    "ascend-responsive-design": ["ascend-responsive-design"],
    "ui-ux-pro-max (quarantined until scanned)": ["ui-ux-pro-max"],
}

SKIP = {"node_modules", "references", ".git", "proc"}


def scan(roots: list[Path]) -> dict[str, list[str]]:
    found: dict[str, list[str]] = {}
    for root in roots:
        if not root.exists():
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            dirnames[:] = [d for d in dirnames if d not in SKIP]
            if "SKILL.md" in filenames:
                found.setdefault(Path(dirpath).name, []).append(dirpath)
    return found


def main() -> None:
    roots = [
        Path.home() / ".claude",
        Path("/home/claude/.claude"),
        ROOT.parent / ".claude",
        ROOT.parent / ".agents",
        ROOT.parent / "skills",
        ROOT / ".claude",
    ]
    found = scan(roots)
    rows = []
    for spec_name, aliases in SPEC_SKILLS.items():
        hits = [(alias, found[alias]) for alias in aliases if alias in found]
        rows.append(
            {
                "spec_name": spec_name,
                "status": "DISCOVERED" if hits else "NOT_FOUND",
                "matched_as": hits[0][0] if hits else None,
                "example_path": hits[0][1][0] if hits else None,
                "copies_on_disk": sum(len(paths) for _, paths in hits),
            }
        )
    report = {
        "generated_at": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
        "scanned_roots": [str(r) for r in roots if r.exists()],
        "distinct_skill_names_on_disk": len(found),
        "spec_skills": rows,
        "summary": {
            "discovered": sum(r["status"] == "DISCOVERED" for r in rows),
            "not_found": sum(r["status"] == "NOT_FOUND" for r in rows),
        },
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["summary"]), "distinct names:", len(found))
    for r in rows:
        if r["status"] == "NOT_FOUND":
            print("NOT_FOUND", r["spec_name"])


if __name__ == "__main__":
    main()
