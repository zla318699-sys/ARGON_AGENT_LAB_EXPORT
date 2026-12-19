"""Phase gate runner: runs every check in order and reports PASS, FAIL or BLOCKED for each one.

Run it with the project's virtual environment, from any folder:

    Linux/macOS:  .venv/bin/python scripts/verify.py
    Windows:      .venv\\Scripts\\python scripts\\verify.py

A missing tool is a FAIL, never a skip. If the resource gate fails, the heavy gates after it are
BLOCKED and not run. Each gate's full output goes to .verify-logs/; values from .env are passed
to the gates but never printed. It starts only the fixed commands listed in default_gates, never a shell.
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import shutil
import subprocess  # nosec B404
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ASCEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ASCEND_ROOT.parent
LEGACY_DIR = "ascend"
BASE_REF = "origin/main"
# Build prompt, section 17: the initial JS target is under 200 KB gzip (counted here as 200,000 bytes).
INITIAL_JS_BUDGET_BYTES = 200_000
# gitleaks v8.30.1, pinned by digest.
GITLEAKS_IMAGE = "zricethezav/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f"
SEMGREP_TARGETS = ("api", "web/src", "web/eslint", "web/vite.config.ts", "scripts")
LOCKFILES = ("api/requirements.txt", "api/requirements-dev.txt", "web/package-lock.json")
TAIL_LINES = 15

Check = Callable[[str], list[str]]
Runner = Callable[..., subprocess.CompletedProcess[str]]
Echo = Callable[[str], None]


@dataclass(frozen=True)
class Gate:
    name: str
    argv: list[str]
    cwd: Path
    # Runs on stdout after a zero exit code; any problem it returns fails the gate.
    check: Check | None = None
    # A failure here blocks every later gate (used for the resource gate).
    stop_on_fail: bool = False


def resolve_tool(name: str) -> str | None:
    """Absolute path of a tool: found on PATH (npm.cmd on Windows included) or given as an existing file."""
    if Path(name).is_absolute():
        return name if Path(name).is_file() else None
    return shutil.which(name)


def load_env_file(path: Path) -> dict[str, str]:
    """KEY=VALUE lines of a .env file; comments, blank lines and lines without '=' are ignored."""
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    return values


def gate_environment(process_env: Mapping[str, str], from_file: Mapping[str, str]) -> dict[str, str]:
    """The environment every gate runs with: .env values first, the real environment over them."""
    return {
        **from_file,
        **process_env,
        "PYTHONUTF8": "1",
        "SEMGREP_ENABLE_VERSION_CHECK": "0",
        "SEMGREP_SEND_METRICS": "off",
        "OSV_SCANNER_LOCAL_DB_CACHE_DIRECTORY": str(ASCEND_ROOT / ".osv-db"),
    }


def secret_values(from_file: Mapping[str, str], env: Mapping[str, str]) -> list[str]:
    """Every value that came from .env (as loaded and as the gates see it), plus passwords inside URLs."""
    values: set[str] = set()
    for key, value in from_file.items():
        for candidate in (value, env.get(key, "")):
            if candidate:
                values.add(candidate)
                try:
                    password = urlsplit(candidate).password
                except ValueError:
                    password = None
                if password:
                    values.add(password)
    # Longest first, so a URL is replaced whole before its password is looked for.
    return sorted(values, key=len, reverse=True)


def redact(text: str, secrets: Sequence[str]) -> str:
    for secret in secrets:
        text = text.replace(secret, "[redacted]")
    return text


def _slug(name: str) -> str:
    return "".join(ch if ch.isalnum() else "-" for ch in name.lower()).strip("-").replace("--", "-")


def run_gates(
    gates: Sequence[Gate],
    run: Runner = subprocess.run,
    *,
    env: Mapping[str, str] | None = None,
    log_dir: Path | None = None,
    echo: Echo = print,
    secrets: Sequence[str] = (),
) -> list[tuple[str, str]]:
    """Run every gate in order; return (name, "PASS" | "FAIL" | "BLOCKED") for each one.

    Every value in `secrets` is replaced with [redacted] in what is printed and logged.
    """
    results: list[tuple[str, str]] = []
    blocked_by: str | None = None
    if log_dir is not None:
        log_dir.mkdir(parents=True, exist_ok=True)
    for index, gate in enumerate(gates, start=1):
        if blocked_by is not None:
            results.append((gate.name, "BLOCKED"))
            echo(f"BLOCKED  {gate.name}  (not run: {blocked_by} failed)")
            continue
        started = time.monotonic()
        output, problems = _run_one(gate, run, env)
        output, problems = redact(output, secrets), [redact(problem, secrets) for problem in problems]
        seconds = time.monotonic() - started
        status = "FAIL" if problems else "PASS"
        results.append((gate.name, status))
        log_note = ""
        if log_dir is not None:
            log_path = log_dir / f"{index:02d}-{_slug(gate.name)}.log"
            header = f"$ {' '.join(gate.argv)}\n(cwd: {gate.cwd})\n\n"
            log_path.write_text(header + output + "".join(f"\n{p}" for p in problems), encoding="utf-8")
            log_note = f"  log: {log_path}"
        if problems:
            echo(f"FAIL     {gate.name}  ({seconds:.1f}s) {'; '.join(problems)}{log_note}")
            for line in output.strip().splitlines()[-TAIL_LINES:]:
                echo(f"         | {line}")
            if gate.stop_on_fail:
                blocked_by = gate.name
        else:
            echo(f"PASS     {gate.name}  ({seconds:.1f}s)")
    return results


def _run_one(gate: Gate, run: Runner, env: Mapping[str, str] | None) -> tuple[str, list[str]]:
    tool = resolve_tool(gate.argv[0])
    if tool is None:
        return "", [f"tool not found: {gate.argv[0]} (install it; see README.md)"]
    try:
        completed = run(
            [tool, *gate.argv[1:]],
            cwd=gate.cwd,
            env=dict(env) if env is not None else None,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
    except OSError as error:
        return "", [f"could not start {gate.argv[0]}: {error}"]
    stdout = completed.stdout or ""
    output = stdout + (completed.stderr or "")
    if completed.returncode != 0:
        return output, [f"exit code {completed.returncode}"]
    if gate.check is not None:
        return output, gate.check(stdout)
    return output, []


def semgrep_test_problems(stdout: str) -> list[str]:
    """Problems in `semgrep --test --json` output; it exits 0 even when it finds no tests at all."""
    try:
        report = json.loads(stdout)
    except json.JSONDecodeError:
        return ["semgrep --test did not print a JSON report"]
    problems = [f"rule without a test fixture: {config}" for config in report.get("config_missing_tests", [])]
    problems += [f"rule with errors: {config}" for config in report.get("config_with_errors", [])]
    results = report.get("results") or {}
    if not results:
        problems.append("semgrep found no rule tests (run it with the rules folder as the working directory)")
    for config, result in results.items():
        for rule_id, check in (result.get("checks") or {}).items():
            if not check.get("passed"):
                problems.append(f"{rule_id} ({config}): expected and reported lines differ")
    return problems


class _InitialScripts(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.paths: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attributes = dict(attrs)
        if tag == "script" and attributes.get("type") == "module" and attributes.get("src"):
            self.paths.append(attributes["src"] or "")
        elif tag == "link" and attributes.get("rel") == "modulepreload" and attributes.get("href"):
            self.paths.append(attributes["href"] or "")


def initial_js_gzip_bytes(dist: Path) -> int:
    """Gzip size (level 9) of the JS a first visit loads: the entry script and its modulepreload chunks."""
    parser = _InitialScripts()
    parser.feed((dist / "index.html").read_text(encoding="utf-8"))
    return sum(
        len(gzip.compress((dist / path.lstrip("/")).read_bytes(), compresslevel=9, mtime=0)) for path in parser.paths
    )


def bundle_problems(dist: Path, budget: int = INITIAL_JS_BUDGET_BYTES) -> list[str]:
    if not (dist / "index.html").is_file():
        return [f"{dist / 'index.html'} is missing: run npm run build first"]
    size = initial_js_gzip_bytes(dist)
    if size == 0:
        return ["index.html loads no JS module: the build looks wrong"]
    if size > budget:
        return [f"initial JS is {size:,} bytes gzip, over the {budget:,}-byte budget"]
    return []


def _git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    git = shutil.which("git")
    if git is None:
        return subprocess.CompletedProcess(["git", *args], 127, stdout="", stderr="git is not installed")
    # Fixed git arguments, no shell.
    return subprocess.run(  # noqa: S603  # nosec B603
        [git, "-C", str(repo), *args], capture_output=True, text=True, encoding="utf-8", errors="replace", check=False
    )


def legacy_problems(repo: Path, base_ref: str = BASE_REF, legacy: str = LEGACY_DIR) -> list[str]:
    """The old ascend/ folder is read-only: no uncommitted, untracked or committed change since base_ref."""
    status = _git(repo, "status", "--porcelain", "--untracked-files=all", "--", legacy)
    if status.returncode != 0:
        return [f"git status failed: {status.stderr.strip()}"]
    problems = [f"uncommitted change in {legacy}/: {line.strip()}" for line in status.stdout.splitlines() if line]
    base = _git(repo, "merge-base", "HEAD", base_ref)
    if base.returncode != 0:
        problems.append(f"cannot find {base_ref} to compare {legacy}/ against: run git fetch origin main")
        return problems
    diff = _git(repo, "diff", "--name-only", base.stdout.strip(), "HEAD", "--", legacy)
    if diff.returncode != 0:
        problems.append(f"git diff failed: {diff.stderr.strip()}")
    problems += [f"committed change in {legacy}/ since {base_ref}: {name}" for name in diff.stdout.splitlines() if name]
    return problems


def default_gates(python: str = sys.executable) -> list[Gate]:
    scripts, api, web = ASCEND_ROOT / "scripts", ASCEND_ROOT / "api", ASCEND_ROOT / "web"
    me = str(Path(__file__).resolve())
    return [
        Gate(
            "resource gate", [python, "resource_check.py", "--workspace", str(ASCEND_ROOT)], scripts, stop_on_fail=True
        ),
        Gate("legacy ascend/ unchanged", [python, me, "--legacy-check"], REPO_ROOT),
        Gate("scripts: ruff check", [python, "-m", "ruff", "check", "."], scripts),
        Gate("scripts: ruff format", [python, "-m", "ruff", "format", "--check", "."], scripts),
        Gate("scripts: mypy", [python, "-m", "mypy"], scripts),
        Gate("scripts: pytest", [python, "-m", "pytest", "-q", "-W", "error"], scripts),
        Gate("scripts: bandit", [python, "-m", "bandit", "-q", "-c", "pyproject.toml", "-r", "."], scripts),
        Gate("api: ruff check", [python, "-m", "ruff", "check", "."], api),
        Gate("api: ruff format", [python, "-m", "ruff", "format", "--check", "."], api),
        Gate("api: mypy", [python, "-m", "mypy"], api),
        Gate("api: pytest", [python, "-m", "pytest", "-q", "-W", "error"], api),
        Gate("api: bandit", [python, "-m", "bandit", "-q", "-c", "pyproject.toml", "-r", "."], api),
        Gate(
            "api: pip-audit",
            [python, "-m", "pip_audit", "--disable-pip", "--progress-spinner", "off"]
            + ["-r", "requirements.txt", "-r", "requirements-dev.txt"],
            api,
        ),
        Gate("web: typecheck", ["npm", "run", "-s", "typecheck"], web),
        Gate("web: lint", ["npm", "run", "-s", "lint"], web),
        Gate("web: format", ["npm", "run", "-s", "format:check"], web),
        Gate("web: test", ["npm", "test"], web),
        Gate("web: build", ["npm", "run", "-s", "build"], web),
        Gate("web: initial JS budget", [python, me, "--bundle-check", str(web / "dist")], ASCEND_ROOT),
        Gate("web: npm audit", ["npm", "audit", "--audit-level=high"], web),
        Gate(
            "semgrep: rule tests",
            ["semgrep", "--test", "--metrics=off", "--json", "."],
            ASCEND_ROOT / ".semgrep",
            check=semgrep_test_problems,
        ),
        Gate(
            "semgrep: scan",
            ["semgrep", "scan", "--config", ".semgrep", "--error", "--metrics=off", "--disable-version-check"]
            + ["--no-git-ignore", "--project-root", ".", "--quiet", *SEMGREP_TARGETS],
            ASCEND_ROOT,
        ),
        Gate(
            "gitleaks",
            ["docker", "run", "--rm", "--mount", f"type=bind,source={REPO_ROOT},target=/repo,readonly"]
            + ["-e", "GIT_CONFIG_COUNT=1", "-e", "GIT_CONFIG_KEY_0=safe.directory", "-e", "GIT_CONFIG_VALUE_0=*"]
            + [GITLEAKS_IMAGE, "git", "/repo", "--config", f"/repo/{ASCEND_ROOT.name}/.gitleaks.toml"]
            + ["--redact", "--no-banner", "--no-color", f"--log-opts=HEAD -- {ASCEND_ROOT.name}"],
            REPO_ROOT,
        ),
        Gate(
            "osv-scanner",
            ["osv-scanner", "scan", "source", "--offline-vulnerabilities", "--download-offline-databases"]
            + ["--no-resolve", *[arg for lockfile in LOCKFILES for arg in ("-L", lockfile)]],
            ASCEND_ROOT,
        ),
    ]


def _report(problems: list[str], echo: Echo) -> int:
    for problem in problems:
        echo(problem)
    return 1 if problems else 0


def main(
    argv: Sequence[str] | None = None,
    *,
    gates: Sequence[Gate] | None = None,
    run: Runner = subprocess.run,
    env_file: Path = ASCEND_ROOT / ".env",
    log_dir: Path = ASCEND_ROOT / ".verify-logs",
    echo: Echo = print,
) -> int:
    parser = argparse.ArgumentParser(description="Run every ASCEND V3 quality and security gate.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--legacy-check", action="store_true", help="only check that the old ascend/ folder is unchanged")
    mode.add_argument("--bundle-check", type=Path, metavar="DIST", help="only check the initial JS budget of a build")
    args = parser.parse_args(argv)

    if args.legacy_check:
        return _report(legacy_problems(REPO_ROOT), echo)
    if args.bundle_check is not None:
        problems = bundle_problems(args.bundle_check)
        if not problems:
            size = initial_js_gzip_bytes(args.bundle_check)
            echo(f"initial JS: {size:,} bytes gzip (budget {INITIAL_JS_BUDGET_BYTES:,})")
        return _report(problems, echo)

    from_file = load_env_file(env_file)
    env = gate_environment(os.environ, from_file)
    secrets = secret_values(from_file, env)
    chosen = default_gates() if gates is None else gates
    results = run_gates(chosen, run, env=env, log_dir=log_dir, echo=echo, secrets=secrets)
    counts = {status: sum(1 for _, s in results if s == status) for status in ("PASS", "FAIL", "BLOCKED")}
    echo(f"\n{counts['PASS']} passed, {counts['FAIL']} failed, {counts['BLOCKED']} blocked, of {len(results)} gates")
    return 0 if counts["PASS"] == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
