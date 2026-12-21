"""Module boundaries: a module may import another module's public service only."""

from __future__ import annotations

import ast
from pathlib import Path

MODULES = Path(__file__).resolve().parent.parent / "ascend_api" / "modules"


def test_modules_only_import_each_others_public_service() -> None:
    violations = []
    for path in MODULES.rglob("*.py"):
        own = path.relative_to(MODULES).parts[0]
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module and node.module.startswith("ascend_api.modules."):
                parts = node.module.split(".")
                other = parts[2]
                if other == own:
                    continue
                if parts[3:] != ["service"]:
                    violations.append(f"{path.relative_to(MODULES)} imports {node.module}")
    assert violations == []
