#!/usr/bin/env python3
"""Small CLI that keeps docs/BUILD-STATE.json current (spec section 26).

python3 scripts/build_state.py show
python3 scripts/build_state.py set T02 PASS --evidence "pytest: 58 passed"
python3 scripts/build_state.py add T02b "Fix review findings" --after T02 --depends T02
python3 scripts/build_state.py next "Build the academic module"
python3 scripts/build_state.py blocker "Figma MCP unreachable (proxy 403)"
python3 scripts/build_state.py commit           # record git HEAD as last_commit
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import subprocess  # runs git only  # nosec B404
from collections.abc import Sequence
from pathlib import Path
from typing import Any, cast

Json = dict[str, Any]

STATE = Path(__file__).resolve().parent.parent / "docs" / "BUILD-STATE.json"
STATUSES = {"PENDING", "IN_PROGRESS", "PASS", "FAIL", "NOT_IMPLEMENTED", "NOT_VERIFIED", "BLOCKED", "DEFERRED"}


def load(path: Path) -> Json:
    return cast(Json, json.loads(path.read_text(encoding="utf-8")))


def save(state: Json, path: Path) -> None:
    state["updated_at"] = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")
    path.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def find(state: Json, task_id: str) -> Json:
    for task in state["tasks"]:
        if task["id"] == task_id:
            return cast(Json, task)
    raise SystemExit(f"unknown task {task_id}")


def main(argv: Sequence[str] | None = None, state_path: Path = STATE) -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("show")
    s = sub.add_parser("set")
    s.add_argument("task")
    s.add_argument("status", choices=sorted(STATUSES))
    s.add_argument("--evidence", action="append", default=[])
    s.add_argument("--note")
    a = sub.add_parser("add")
    a.add_argument("task")
    a.add_argument("title")
    a.add_argument("--after", required=True, help="the task the new one follows in the list")
    a.add_argument("--depends", action="append", default=[])
    n = sub.add_parser("next")
    n.add_argument("text")
    b = sub.add_parser("blocker")
    b.add_argument("text")
    sub.add_parser("commit")
    args = parser.parse_args(argv)

    state = load(state_path)
    if args.cmd == "show":
        for task in state["tasks"]:
            print(f"{task['id']:4} {task['status']:15} {task['title']}")
        print("next:", state.get("next_step"))
        return
    if args.cmd == "set":
        task = find(state, args.task)
        task["status"] = args.status
        stamp = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")
        for item in args.evidence:
            task.setdefault("evidence", []).append({"at": stamp, "text": item})
        if args.note:
            task["notes"] = args.note
        state["current_task"] = args.task
    elif args.cmd == "add":
        if any(task["id"] == args.task for task in state["tasks"]):
            raise SystemExit(f"task {args.task} already exists")
        anchor = state["tasks"].index(find(state, args.after))
        new = {"id": args.task, "title": args.title, "depends_on": args.depends, "status": "PENDING"}
        state["tasks"].insert(anchor + 1, new)
    elif args.cmd == "next":
        state["next_step"] = args.text
    elif args.cmd == "blocker":
        state.setdefault("blockers", []).append(args.text)
    elif args.cmd == "commit":
        git = shutil.which("git")
        if git is None:
            raise SystemExit("git is not on PATH")
        head = subprocess.run([git, "rev-parse", "HEAD"], capture_output=True, text=True, check=True)  # noqa: S603  # nosec B603
        state["last_commit"] = head.stdout.strip()
    save(state, state_path)


if __name__ == "__main__":
    main()
