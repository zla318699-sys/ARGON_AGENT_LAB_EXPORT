"""Argument handling of the browser-suite runner. The run itself is exercised by `npm run e2e`."""
# ruff: noqa: S101  (pytest asserts)

from __future__ import annotations

import e2e_stack
import pytest


@pytest.mark.parametrize(
    ("argv", "skip_build", "passed"),
    [
        # `npm run e2e -- --project=screens` reaches the runner without a separator.
        (["--project=screens"], False, ["--project=screens"]),
        (["--skip-build", "--", "--project=screens"], True, ["--project=screens"]),
        (
            ["--project", "screens", "e2e/auth.spec.ts", "--workers=1"],
            False,
            ["--project", "screens", "e2e/auth.spec.ts", "--workers=1"],
        ),
        (["e2e/auth.spec.ts", "-g", "sign in", "--skip-build"], True, ["e2e/auth.spec.ts", "-g", "sign in"]),
        # After the separator everything belongs to Playwright, even a name the runner knows.
        (["--", "--skip-build"], False, ["--skip-build"]),
        # No abbreviations: only the exact runner option is taken.
        (["--skip", "x"], False, ["--skip", "x"]),
        ([], False, []),
    ],
)
def test_runner_takes_its_own_option_and_passes_the_rest_in_order(argv: list[str], skip_build: bool, passed: list[str]) -> None:
    options = e2e_stack.parse_args(argv)
    assert options.skip_build is skip_build
    assert options.playwright_args == passed
