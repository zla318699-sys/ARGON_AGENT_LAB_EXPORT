"""Tests for the governance verifier: it must reject bad evidence, not just pass good evidence."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

import verify_toolchain_governance as gov

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture()
def tree(tmp_path: Path) -> Path:
    (tmp_path / "docs" / "governance").mkdir(parents=True)
    shutil.copy(ROOT / "docs" / "BUILD-STATE.json", tmp_path / "docs" / "BUILD-STATE.json")
    shutil.copy(ROOT / "docs" / "governance" / "TOOLCHAIN-REGISTRY.json", tmp_path / "docs" / "governance")
    return tmp_path


def write_log(tree: Path, *entries: dict[str, str]) -> None:
    lines = [json.dumps(e) for e in entries]
    (tree / "docs" / "governance" / "TOOL-USAGE-LOG.jsonl").write_text("\n".join(lines) + "\n")


GOOD = {"task_id": "T01", "tool": "docker", "kind": "cli", "status": "VERIFIED", "result": "ok", "at": "2026-12-21"}


def test_real_records_pass() -> None:
    errors, stats = gov.check(ROOT)
    assert errors == []
    assert "/" in str(stats["coverage"])


def test_good_entry_passes(tree: Path) -> None:
    write_log(tree, GOOD)
    assert gov.check(tree)[0] == []


def test_duplicate_evidence_rejected(tree: Path) -> None:
    write_log(tree, GOOD, GOOD)
    assert any("duplicate" in e for e in gov.check(tree)[0])


def test_unknown_task_rejected(tree: Path) -> None:
    write_log(tree, {**GOOD, "task_id": "T99"})
    assert any("unknown task_id" in e for e in gov.check(tree)[0])


def test_secret_rejected(tree: Path) -> None:
    write_log(tree, {**GOOD, "result": "password=hunter22"})
    assert any("secret" in e for e in gov.check(tree)[0])


def test_missing_field_rejected(tree: Path) -> None:
    bad = dict(GOOD)
    del bad["result"]
    write_log(tree, bad)
    assert any("missing" in e for e in gov.check(tree)[0])


def test_blocked_tools_stay_in_denominator(tree: Path) -> None:
    write_log(tree, GOOD)
    _, stats = gov.check(tree)
    total = int(str(stats["coverage"]).split("/")[1])
    assert total >= len(stats["mandatory_mcp_blocked"])  # type: ignore[arg-type]
    assert "Motion Docs MCP" in stats["mandatory_mcp_blocked"]  # type: ignore[operator]
