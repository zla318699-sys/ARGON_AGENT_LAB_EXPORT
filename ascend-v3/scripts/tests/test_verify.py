import gzip
import json
import shutil
import subprocess
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import pytest

import verify
from verify import Gate


class FakeRun:
    """Stands in for subprocess.run: records each call and returns the exit code set for that gate."""

    def __init__(self, exit_codes: Mapping[str, int] | None = None, stdout: str = "") -> None:
        self.exit_codes = dict(exit_codes or {})
        self.stdout = stdout
        self.calls: list[tuple[list[str], Path, dict[str, str]]] = []

    def __call__(self, argv: list[str], **kwargs: Any) -> subprocess.CompletedProcess[str]:
        self.calls.append((argv, kwargs["cwd"], kwargs["env"]))
        return subprocess.CompletedProcess(argv, self.exit_codes.get(argv[-1], 0), stdout=self.stdout, stderr="")


def gate(name: str, tmp_path: Path, **kwargs: Any) -> Gate:
    return Gate(name, [sys.executable, "-c", name], tmp_path, **kwargs)


def test_missing_tool_is_fail_not_skip(tmp_path: Path) -> None:
    run = FakeRun()
    results = verify.run_gates([Gate("needs a tool", ["no-such-tool-ascend-xyz"], tmp_path)], run, echo=lambda _: None)
    assert results == [("needs a tool", "FAIL")]
    assert run.calls == []


def test_runs_every_gate_in_order_and_reports_each(tmp_path: Path) -> None:
    run = FakeRun({"second": 1})
    gates = [gate("first", tmp_path), gate("second", tmp_path), gate("third", tmp_path)]
    results = verify.run_gates(gates, run, echo=lambda _: None)
    assert results == [("first", "PASS"), ("second", "FAIL"), ("third", "PASS")]
    assert [argv[-1] for argv, _, _ in run.calls] == ["first", "second", "third"]


def test_exit_code_nonzero_when_any_gate_fails(tmp_path: Path) -> None:
    env_file = tmp_path / "missing.env"
    passing = [gate("a", tmp_path), gate("b", tmp_path)]
    assert verify.main([], gates=passing, run=FakeRun(), env_file=env_file, log_dir=tmp_path, echo=lambda _: None) == 0
    failing = [gate("a", tmp_path), gate("b", tmp_path)]
    run = FakeRun({"b": 2})
    assert verify.main([], gates=failing, run=run, env_file=env_file, log_dir=tmp_path, echo=lambda _: None) == 1


def test_resolve_tool_uses_which(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[str] = []

    def fake_which(name: str) -> str | None:
        seen.append(name)
        return r"C:\Program Files\nodejs\npm.CMD" if name == "npm" else None

    monkeypatch.setattr(shutil, "which", fake_which)
    assert verify.resolve_tool("npm") == r"C:\Program Files\nodejs\npm.CMD"
    assert verify.resolve_tool("semgrep") is None
    assert seen == ["npm", "semgrep"]
    assert verify.resolve_tool(sys.executable) == sys.executable


def test_gate_runs_the_resolved_tool_path(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setattr(shutil, "which", lambda name: "/opt/node/bin/npm.cmd" if name == "npm" else None)
    run = FakeRun()
    verify.run_gates([Gate("web: test", ["npm", "test"], tmp_path)], run, echo=lambda _: None)
    assert run.calls[0][0] == ["/opt/node/bin/npm.cmd", "test"]
    assert run.calls[0][1] == tmp_path


def test_load_env_file_ignores_comments_and_blanks(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("# comment\n\nA=1\n  B = two=2  \n# C=3\nnot a pair\n", encoding="utf-8")
    assert verify.load_env_file(env_file) == {"A": "1", "B": "two=2"}
    assert verify.load_env_file(tmp_path / "absent.env") == {}


def test_env_file_values_reach_gates_but_are_never_printed(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.delenv("ASCEND_VERIFY_TEST_URL", raising=False)
    env_file = tmp_path / ".env"
    env_file.write_text("ASCEND_VERIFY_TEST_URL=postgresql://postgres:pw-SENTINEL-123@127.0.0.1:55432/postgres\n")
    printed: list[str] = []
    run = FakeRun({"b": 1})
    gates = [gate("a", tmp_path), gate("b", tmp_path)]
    verify.main([], gates=gates, run=run, env_file=env_file, log_dir=tmp_path, echo=printed.append)
    assert [env.get("ASCEND_VERIFY_TEST_URL", "").count("pw-SENTINEL-123") for _, _, env in run.calls] == [1, 1]
    assert not any("pw-SENTINEL-123" in line for line in printed)


def test_env_file_values_are_redacted_from_gate_output_and_logs(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.delenv("ASCEND_VERIFY_TEST_PASSWORD", raising=False)
    env_file = tmp_path / ".env"
    # A fake value for the redaction test, not a credential.
    env_file.write_text("ASCEND_VERIFY_TEST_PASSWORD=pw-SENTINEL-456\n")  # gitleaks:allow
    printed: list[str] = []
    run = FakeRun({"b": 1}, stdout="E  assert 'postgresql://postgres:pw-SENTINEL-456@db' == 'x'")
    gates = [gate("a", tmp_path), gate("b", tmp_path)]
    verify.main([], gates=gates, run=run, env_file=env_file, log_dir=tmp_path / "logs", echo=printed.append)
    logs = "".join(path.read_text(encoding="utf-8") for path in (tmp_path / "logs").iterdir())
    assert "pw-SENTINEL-456" not in logs
    assert not any("pw-SENTINEL-456" in line for line in printed)
    assert "[redacted]" in logs
    assert any("[redacted]" in line for line in printed)


def test_process_environment_wins_over_the_env_file() -> None:
    env = verify.gate_environment({"A": "from-process"}, {"A": "from-file", "B": "file-only"})
    assert env["A"] == "from-process"
    assert env["B"] == "file-only"
    assert env["PYTHONUTF8"] == "1"


def test_check_can_fail_a_gate_whose_command_succeeded(tmp_path: Path) -> None:
    run = FakeRun(stdout="report")
    results = verify.run_gates(
        [gate("checked", tmp_path, check=lambda stdout: [f"bad {stdout}"])], run, echo=lambda _: None
    )
    assert results == [("checked", "FAIL")]


def test_failed_stop_gate_blocks_the_rest(tmp_path: Path) -> None:
    run = FakeRun({"resources": 1})
    gates = [gate("resources", tmp_path, stop_on_fail=True), gate("heavy", tmp_path), gate("heavier", tmp_path)]
    results = verify.run_gates(gates, run, echo=lambda _: None)
    assert results == [("resources", "FAIL"), ("heavy", "BLOCKED"), ("heavier", "BLOCKED")]
    assert len(run.calls) == 1


def test_failing_gate_output_goes_to_its_log(tmp_path: Path) -> None:
    run = FakeRun({"b": 1}, stdout="the reason it failed")
    printed: list[str] = []
    verify.run_gates([gate("a", tmp_path), gate("b", tmp_path)], run, log_dir=tmp_path / "logs", echo=printed.append)
    log = tmp_path / "logs" / "02-b.log"
    assert "the reason it failed" in log.read_text(encoding="utf-8")
    assert any("02-b.log" in line for line in printed)


def semgrep_report(**overrides: Any) -> str:
    report: dict[str, Any] = {
        "config_missing_tests": [],
        "config_with_errors": [],
        "results": {"no-eval.yml": {"checks": {"no-eval": {"passed": True, "matches": {}, "errors": []}}}},
    }
    report.update(overrides)
    return json.dumps(report)


def test_semgrep_report_passes_when_every_rule_has_passing_tests() -> None:
    assert verify.semgrep_test_problems(semgrep_report()) == []


@pytest.mark.parametrize(
    ("report", "expected"),
    [
        (semgrep_report(config_missing_tests=["no-new.yml"]), "no-new.yml"),
        (semgrep_report(config_with_errors=["broken.yml"]), "broken.yml"),
        (semgrep_report(results={}), "no rule tests"),
        (
            semgrep_report(results={"no-eval.yml": {"checks": {"no-eval": {"passed": False}}}}),
            "no-eval",
        ),
        ("not json", "JSON"),
    ],
)
def test_semgrep_report_problems(report: str, expected: str) -> None:
    problems = verify.semgrep_test_problems(report)
    assert problems
    assert any(expected in problem for problem in problems)


def write_dist(dist: Path, entry: bytes, preload: bytes) -> None:
    (dist / "assets").mkdir(parents=True)
    (dist / "assets" / "index.js").write_bytes(entry)
    (dist / "assets" / "vendor.js").write_bytes(preload)
    (dist / "assets" / "lazy.js").write_bytes(b"x" * 10_000)
    (dist / "index.html").write_text(
        '<!doctype html><html><head><script type="module" crossorigin src="/assets/index.js"></script>'
        '<link rel="modulepreload" crossorigin href="/assets/vendor.js"></head><body></body></html>',
        encoding="utf-8",
    )


def test_initial_js_counts_the_entry_and_its_preloads_only(tmp_path: Path) -> None:
    entry, preload = b"console.log(1);" * 50, b"export const v = 2;" * 80
    write_dist(tmp_path, entry, preload)
    expected = len(gzip.compress(entry, compresslevel=9, mtime=0)) + len(
        gzip.compress(preload, compresslevel=9, mtime=0)
    )
    assert verify.initial_js_gzip_bytes(tmp_path) == expected


def test_bundle_budget(tmp_path: Path) -> None:
    write_dist(tmp_path, b"a" * 100, b"b" * 100)
    assert verify.bundle_problems(tmp_path, budget=200_000) == []
    assert verify.bundle_problems(tmp_path, budget=10) != []
    assert "npm run build" in verify.bundle_problems(tmp_path / "missing")[0]


def git(repo: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True)


@pytest.fixture
def legacy_repo(tmp_path: Path) -> Path:
    git(tmp_path, "init", "-q", "-b", "main")
    git(tmp_path, "config", "user.email", "test@example.invalid")
    git(tmp_path, "config", "user.name", "test")
    (tmp_path / "ascend").mkdir()
    (tmp_path / "ascend" / "old.txt").write_text("old\n")
    (tmp_path / "ascend-v3").mkdir()
    (tmp_path / "ascend-v3" / "new.txt").write_text("new\n")
    git(tmp_path, "add", ".")
    git(tmp_path, "commit", "-q", "-m", "base")
    git(tmp_path, "update-ref", "refs/remotes/origin/main", "HEAD")
    git(tmp_path, "switch", "-q", "-c", "work")
    return tmp_path


def test_legacy_check_passes_when_only_the_new_folder_changes(legacy_repo: Path) -> None:
    (legacy_repo / "ascend-v3" / "new.txt").write_text("changed\n")
    git(legacy_repo, "commit", "-q", "-am", "work")
    assert verify.legacy_problems(legacy_repo) == []


def test_legacy_check_catches_uncommitted_untracked_and_committed_changes(legacy_repo: Path) -> None:
    (legacy_repo / "ascend" / "old.txt").write_text("edited\n")
    assert any("old.txt" in problem for problem in verify.legacy_problems(legacy_repo))
    git(legacy_repo, "commit", "-q", "-am", "edit legacy")
    assert any("committed" in problem and "old.txt" in problem for problem in verify.legacy_problems(legacy_repo))
    (legacy_repo / "ascend" / "stray.txt").write_text("new file\n")
    assert any("stray.txt" in problem for problem in verify.legacy_problems(legacy_repo))


def test_legacy_check_says_how_to_get_the_base_branch(legacy_repo: Path) -> None:
    git(legacy_repo, "update-ref", "-d", "refs/remotes/origin/main")
    problems = verify.legacy_problems(legacy_repo)
    assert any("git fetch origin main" in problem for problem in problems)


def test_default_gates_cover_the_phase_0_checks_in_order() -> None:
    names = [g.name for g in verify.default_gates()]
    assert names[0] == "resource gate"
    assert names[1] == "legacy ascend/ unchanged"
    expected_order = [
        "scripts: pytest",
        "api: pytest",
        "api: pip-audit",
        "web: build",
        "web: initial JS budget",
        "web: npm audit",
        "semgrep: rule tests",
        "semgrep: scan",
        "gitleaks",
        "osv-scanner",
    ]
    positions = [names.index(name) for name in expected_order]
    assert positions == sorted(positions)
    assert verify.default_gates()[0].stop_on_fail


def test_secret_values_include_passwords_inside_urls_longest_first() -> None:
    url = "postgresql://postgres:pw-SENTINEL-789@127.0.0.1:55432/postgres"
    secrets = verify.secret_values({"ASCEND_TEST_ADMIN_URL": url}, {"ASCEND_TEST_ADMIN_URL": url})
    assert secrets == [url, "pw-SENTINEL-789"]
    assert verify.redact(f"could not use {url} or pw-SENTINEL-789", secrets) == "could not use [redacted] or [redacted]"
