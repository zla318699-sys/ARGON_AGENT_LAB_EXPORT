"""The build-state CLI: a task is added where it belongs, never twice, and unknown tasks are refused."""
# ruff: noqa: S101  (pytest asserts)

from __future__ import annotations

import json
from pathlib import Path

import build_state
import pytest


def write_state(tmp_path: Path) -> Path:
    path = tmp_path / "BUILD-STATE.json"
    tasks = [
        {"id": "T01", "title": "one", "depends_on": [], "status": "PASS"},
        {"id": "T02", "title": "two", "depends_on": ["T01"], "status": "PENDING"},
    ]
    path.write_text(json.dumps({"tasks": tasks}), encoding="utf-8")
    return path


def test_add_inserts_a_pending_task_after_the_named_one(tmp_path: Path) -> None:
    path = write_state(tmp_path)
    build_state.main(["add", "T01b", "Fix review findings", "--after", "T01", "--depends", "T01"], state_path=path)
    tasks = json.loads(path.read_text(encoding="utf-8"))["tasks"]
    assert [task["id"] for task in tasks] == ["T01", "T01b", "T02"]
    assert tasks[1] == {"id": "T01b", "title": "Fix review findings", "depends_on": ["T01"], "status": "PENDING"}


def test_add_refuses_an_id_that_exists(tmp_path: Path) -> None:
    path = write_state(tmp_path)
    with pytest.raises(SystemExit, match="already exists"):
        build_state.main(["add", "T02", "again", "--after", "T01"], state_path=path)


def test_add_refuses_an_unknown_anchor(tmp_path: Path) -> None:
    path = write_state(tmp_path)
    with pytest.raises(SystemExit, match="unknown task"):
        build_state.main(["add", "T05", "five", "--after", "T04"], state_path=path)


def test_set_refuses_an_unknown_task(tmp_path: Path) -> None:
    path = write_state(tmp_path)
    with pytest.raises(SystemExit, match="unknown task"):
        build_state.main(["set", "T09", "PASS"], state_path=path)
