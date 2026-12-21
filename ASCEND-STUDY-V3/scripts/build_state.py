#!/usr/bin/env python3
"""Small CLI that keeps docs/BUILD-STATE.json current (spec section 26).

  python3 scripts/build_state.py show
  python3 scripts/build_state.py set T02 PASS --evidence "pytest: 58 passed"
  python3 scripts/build_state.py next "Build the academic module"
  python3 scripts/build_state.py blocker "Figma MCP unreachable (proxy 403)"
  python3 scripts/build_state.py commit           # record git HEAD as last_commit
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
from pathlib import Path

STATE = Path(__file__).resolve().parent.parent / "docs" / "BUILD-STATE.json"
STATUSES = {"PENDING", "IN_PROGRESS", "PASS", "FAIL", "NOT_IMPLEMENTED", "NOT_VERIFIED", "BLOCKED", "DEFERRED"}


def load() -> dict:
    return json.loads(STATE.read_text(encoding="utf-8"))


def save(state: dict) -> None:
    state["updated_at"] = dt.datetime.now(dt.UTC).isoformat(timespec="seconds")
    STATE.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def find(state: dict, task_id: str) -> dict:
    for task in state["tasks"]:
        if task["id"] == task_id:
            return task
    raise SystemExit(f"unknown task {task_id}")


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("show")
    s = sub.add_parser("set")
    s.add_argument("task")
    s.add_argument("status", choices=sorted(STATUSES))
    s.add_argument("--evidence", action="append", default=[])
    s.add_argument("--note")
    n = sub.add_parser("next")
    n.add_argument("text")
    b = sub.add_parser("blocker")
    b.add_argument("text")
    sub.add_parser("commit")
    args = parser.parse_args()

    state = load()
    if args.cmd == "show":
        for task in state["tasks"]:
            print(f'{task["id"]:4} {task["status"]:15} {task["title"]}')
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
    elif args.cmd == "next":
        state["next_step"] = args.text
    elif args.cmd == "blocker":
        state.setdefault("blockers", []).append(args.text)
    elif args.cmd == "commit":
        head = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True)
        state["last_commit"] = head.stdout.strip()
    save(state)


if __name__ == "__main__":
    main()
