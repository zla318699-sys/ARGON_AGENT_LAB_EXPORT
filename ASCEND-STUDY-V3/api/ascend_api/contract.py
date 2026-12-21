"""Export the OpenAPI contract that the web client is generated from.

    python -m ascend_api.contract            # writes ../web/src/api/openapi.json
    python -m ascend_api.contract --check    # exits 1 when the committed file is stale

Building the document needs no database: the engine is created but never connected.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from ascend_api.core.config import Settings
from ascend_api.main import create_app

DEFAULT_TARGET = Path(__file__).resolve().parents[2] / "web" / "src" / "api" / "openapi.json"


def document() -> dict[str, Any]:
    app = create_app(Settings(env="development"))
    return app.openapi()


def render() -> str:
    return json.dumps(document(), ensure_ascii=False, indent=2, sort_keys=True) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m ascend_api.contract")
    parser.add_argument("--check", action="store_true", help="fail when the committed contract is stale")
    parser.add_argument("--target", type=Path, default=DEFAULT_TARGET)
    args = parser.parse_args(argv)
    fresh = render()
    if args.check:
        current = args.target.read_text(encoding="utf-8") if args.target.is_file() else ""
        if current != fresh:
            print(f"stale contract: {args.target}", file=sys.stderr)
            return 1
        print("contract is up to date")
        return 0
    args.target.parent.mkdir(parents=True, exist_ok=True)
    args.target.write_text(fresh, encoding="utf-8")
    print(f"wrote {args.target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
