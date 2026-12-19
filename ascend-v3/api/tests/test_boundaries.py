from pathlib import Path

from boundaries import find_violations


def _package(root: Path, files: dict[str, str]) -> Path:
    base = {
        "ascend_api/__init__.py": "",
        "ascend_api/core/__init__.py": "",
        "ascend_api/modules/__init__.py": "",
        "ascend_api/modules/a/__init__.py": "",
        "ascend_api/modules/b/__init__.py": "",
    }
    for rel, text in {**base, **files}.items():
        path = root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    return root


def test_flags_deep_import_from_other_module(tmp_path: Path) -> None:
    root = _package(tmp_path, {"ascend_api/modules/a/service.py": "from ascend_api.modules.b.models import Thing\n"})
    violations = find_violations(root)
    assert len(violations) == 1
    assert "ascend_api.modules.b.models" in violations[0]


def test_flags_package_level_import_of_other_module(tmp_path: Path) -> None:
    root = _package(tmp_path, {"ascend_api/modules/a/service.py": "from ascend_api.modules import b\n"})
    assert len(find_violations(root)) == 1


def test_allows_other_modules_service(tmp_path: Path) -> None:
    root = _package(
        tmp_path,
        {
            "ascend_api/modules/a/service.py": (
                "from ascend_api.modules.b.service import do_thing\nfrom ascend_api.modules.b import service\n"
            )
        },
    )
    assert find_violations(root) == []


def test_allows_own_module_internals(tmp_path: Path) -> None:
    root = _package(
        tmp_path,
        {"ascend_api/modules/a/service.py": "from ascend_api.modules.a.models import Row\nfrom .models import Row2\n"},
    )
    assert find_violations(root) == []


def test_flags_core_importing_modules(tmp_path: Path) -> None:
    root = _package(tmp_path, {"ascend_api/core/db.py": "import ascend_api.modules.a.service\n"})
    violations = find_violations(root)
    assert len(violations) == 1
    assert "ascend_api.core.db" in violations[0]


def test_resolves_relative_imports(tmp_path: Path) -> None:
    root = _package(tmp_path, {"ascend_api/modules/a/service.py": "from ..b import models\n"})
    violations = find_violations(root)
    assert len(violations) == 1
    assert "ascend_api.modules.b.models" in violations[0]


def test_codebase_has_no_violations() -> None:
    assert find_violations(Path(__file__).resolve().parents[1]) == []
