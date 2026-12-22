#!/usr/bin/env bash
# Every local quality gate, one after the other, stopping at the first failure (decision D-033).
# Run from anywhere:  ASCEND_TEST_ADMIN_URL=... bash ASCEND-STUDY-V3/scripts/ci_local.sh
# Needs the test database (docs/TESTING.md), network access for the two dependency audits, and Go
# the first time, to build the pinned gitleaks from source (scripts/secret_scan.sh).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PY="$ROOT/.venv/bin/python"
BIN="$ROOT/.venv/bin"

step() {
  local name="$1"
  shift
  local start=$SECONDS
  printf '\n== %s\n' "$name"
  if ! "$@"; then
    printf '\nFAIL: %s\n' "$name" >&2
    exit 1
  fi
  printf -- '-- ok: %s (%ss)\n' "$name" "$((SECONDS - start))"
}

old_project_untouched() {
  # Outside ASCEND-STUDY-V3 this branch may change only the root tsconfig.json exclusion (D-002),
  # and nothing there may be left uncommitted.
  local repo base changed dirty
  repo="$(git -C "$ROOT" rev-parse --show-toplevel)"
  base="$(git -C "$repo" merge-base HEAD origin/main)"
  changed="$(git -C "$repo" diff --name-only "$base" HEAD -- . ':(exclude)ASCEND-STUDY-V3')"
  dirty="$(git -C "$repo" status --porcelain -- . ':(exclude)ASCEND-STUDY-V3')"
  if [[ "$changed" != "tsconfig.json" && -n "$changed" ]] || [[ -n "$dirty" ]]; then
    printf 'changed outside ASCEND-STUDY-V3:\n%s\n%s\n' "$changed" "$dirty" >&2
    return 1
  fi
}

need_test_database() {
  if [[ -z "${ASCEND_TEST_ADMIN_URL:-}" ]]; then
    echo 'ASCEND_TEST_ADMIN_URL is not set: start docker-compose.test.yml and export it (docs/TESTING.md).' >&2
    return 1
  fi
}

in_api() { (cd "$ROOT/api" && "$@"); }
in_web() { (cd "$ROOT/web" && "$@"); }

step "resources (spec 16)" "$PY" "$ROOT/scripts/resource_check.py"
step "old project untouched" old_project_untouched
step "secrets: history and working tree (gitleaks)" bash "$ROOT/scripts/secret_scan.sh"
step "test database configured" need_test_database

step "api: lint" in_api "$BIN/ruff" check .
step "api: format" in_api "$BIN/ruff" format --check .
step "api: types" in_api "$BIN/mypy"
step "api: security lint" in_api "$BIN/bandit" -q -c pyproject.toml -r ascend_api
step "api: tests" in_api "$PY" -m pytest

step "scripts: lint" in_api "$BIN/ruff" check --config pyproject.toml ../scripts
step "scripts: format" in_api "$BIN/ruff" format --config pyproject.toml --check ../scripts
step "scripts: types" in_api "$BIN/mypy" "$ROOT"/scripts/*.py
step "scripts: tests" "$PY" -m pytest -q "$ROOT/scripts"
step "governance records" "$PY" "$ROOT/scripts/verify_toolchain_governance.py"

step "web: types" in_web npm run --silent typecheck
step "web: lint" in_web npm run --silent lint
step "web: format" in_web npm run --silent format:check
step "web: unit tests" in_web npm run --silent test
step "web: API contract current" in_web npm run --silent api:contract -- --check
step "web: build" in_web npm run --silent build
step "web: size budget" in_web npm run --silent size
step "web: browser suite" in_web npm run --silent e2e -- --skip-build

step "audit: python packages" in_api "$BIN/pip-audit" --progress-spinner off
step "audit: npm packages" in_web npm audit

printf '\nAll local gates passed.\n'
