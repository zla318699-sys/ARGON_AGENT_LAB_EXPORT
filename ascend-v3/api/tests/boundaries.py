"""Module boundary checker (build prompt, section 13.2).

Rules, checked on the source with ``ast`` (nothing is imported):
- Code in ``ascend_api.modules.<a>`` may import another module ``<b>`` only as ``ascend_api.modules.<b>.service``.
- Code in ``ascend_api.core`` may not import ``ascend_api.modules`` at all.
Relative imports are resolved to absolute names before the rules apply.
"""

from __future__ import annotations

import ast
from pathlib import Path

PACKAGE = "ascend_api"
MODULES = f"{PACKAGE}.modules"
CORE = f"{PACKAGE}.core"


def _module_name(path: Path, src_root: Path) -> tuple[str, bool]:
    parts = list(path.relative_to(src_root).with_suffix("").parts)
    is_package = parts[-1] == "__init__"
    if is_package:
        parts = parts[:-1]
    return ".".join(parts), is_package


def _resolve_from(node: ast.ImportFrom, current: str, is_package: bool) -> str:
    if node.level == 0:
        return node.module or ""
    base = current.split(".") if is_package else current.split(".")[:-1]
    base = base[: len(base) - (node.level - 1)]
    return ".".join([*base, node.module] if node.module else base)


def _targets(node: ast.AST, current: str, is_package: bool) -> list[str]:
    if isinstance(node, ast.Import):
        return [alias.name for alias in node.names]
    if isinstance(node, ast.ImportFrom):
        module = _resolve_from(node, current, is_package)
        # Names taken from a package at module level or above are submodules (or package attributes): judge each.
        if module == MODULES or (module.startswith(MODULES + ".") and module.count(".") == 2):
            return [f"{module}.{alias.name}" for alias in node.names]
        return [module]
    return []


def _violation(current: str, target: str) -> str | None:
    if current.startswith(CORE) and (target == MODULES or target.startswith(MODULES + ".")):
        return f"{current} imports {target}: core must not depend on modules"
    if not current.startswith(MODULES + "."):
        return None
    if not (target == MODULES or target.startswith(MODULES + ".")):
        return None
    own = current.split(".")[2]
    parts = target.split(".")
    if len(parts) >= 3 and parts[2] == own:
        return None
    if len(parts) >= 4 and parts[3] == "service":
        return None
    return f"{current} imports {target}: other modules are reachable only through their service"


def find_violations(src_root: Path) -> list[str]:
    """Return one line per boundary violation under ``src_root/ascend_api``."""
    violations: list[str] = []
    for path in sorted((src_root / PACKAGE).rglob("*.py")):
        current, is_package = _module_name(path, src_root)
        tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
        for node in ast.walk(tree):
            for target in _targets(node, current, is_package):
                problem = _violation(current, target)
                if problem:
                    line = getattr(node, "lineno", 0)
                    violations.append(f"{path.relative_to(src_root)}:{line}: {problem}")
    return violations
