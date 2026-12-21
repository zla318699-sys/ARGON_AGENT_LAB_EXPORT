"""API contract: the web client is generated from this exact OpenAPI document (spec 13.2)."""

from __future__ import annotations

import json
from pathlib import Path

from ascend_api import contract

COMMITTED = Path(__file__).resolve().parents[2] / "web" / "src" / "api" / "openapi.json"


def test_committed_contract_matches_the_running_api() -> None:
    assert COMMITTED.is_file(), "run: python -m ascend_api.contract (then npm run api:types in web/)"
    assert COMMITTED.read_text(encoding="utf-8") == contract.render(), "contract drifted: regenerate it"


def test_every_route_is_versioned_and_documented() -> None:
    document = json.loads(contract.render())
    assert document["paths"]
    for path, operations in document["paths"].items():
        assert path.startswith("/api/v1/"), path
        for method, operation in operations.items():
            assert operation.get("operationId"), f"{method} {path}"
