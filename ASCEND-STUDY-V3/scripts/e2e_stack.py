"""Run the browser suite against the real API, the built web app and a real PostgreSQL test database.

    export ASCEND_TEST_ADMIN_URL=postgresql://...@127.0.0.1:55433/...
    .venv/bin/python scripts/e2e_stack.py [--skip-build] [playwright args]   # or, from web/: npm run e2e -- [args]

What it does, in order, and always undoes:
  1. Creates a fresh database ``ascend_test_e2e_<random>`` on the *test* cluster with random role passwords,
     marks it as a throwaway test database and checks the marker before migrating (spec 28).
  2. Seeds the two synthetic demo tenants with a random per-run password that only this process and the
     browser tests see. Nothing is printed.
  3. Starts the API (uvicorn) and ``vite preview`` of the production build, which proxies /api to it.
  4. Runs ``playwright test --trace off`` with the given arguments.
  5. Stops both servers and drops the database, even after a failure or Ctrl-C.

Safety: opt-in only (ASCEND_TEST_ADMIN_URL), refuses the development port, never reuses a database and
never touches the old project or its containers. Secure cookies stay on: browsers treat 127.0.0.1 as a
secure context, so nothing is weakened to make the suite pass.

The suite signs in many times from one loopback address, so login rate limits are raised for this run
only; the limiter itself is covered by the backend tests. Run it alone: like the backend suite, the
bootstrap re-keys the cluster-wide ascend_* roles of the test cluster.
"""

from __future__ import annotations

import argparse
import os
import secrets
import shutil
import signal
import socket
import subprocess  # developer tooling: fixed commands, never a shell  # nosec B404
import sys
import tempfile
import time
import urllib.error
import urllib.request
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API_DIR = ROOT / "api"
WEB_DIR = ROOT / "web"
sys.path.insert(0, str(API_DIR))

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402

from ascend_api import dbadmin, seed  # noqa: E402
from ascend_api.core.security import Passwords  # noqa: E402

HOST = "127.0.0.1"
API_PORT = 8765
WEB_PORT = 4173
BASE_URL = f"http://{HOST}:{WEB_PORT}"


def say(message: str) -> None:
    print(f"[e2e] {message}", flush=True)


def tool(name: str) -> str:
    """Absolute path of a developer tool, so no command is resolved from an unexpected place."""
    path = shutil.which(name)
    if path is None:
        raise SystemExit(f"[e2e] {name} is not on PATH")
    return path


def port_is_free(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        return sock.connect_ex((HOST, port)) != 0


def wait_for(url: str, process: subprocess.Popen[bytes], log: Path, timeout: float = 60.0) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"{url} exited early; last log lines:\n{tail(log)}")
        try:
            with urllib.request.urlopen(url, timeout=2) as response:  # fixed loopback URL  # noqa: S310  # nosec B310
                if response.status == 200:
                    return
        except (urllib.error.URLError, ConnectionError, TimeoutError):
            pass
        time.sleep(0.3)
    raise RuntimeError(f"{url} did not answer within {timeout:.0f}s; last log lines:\n{tail(log)}")


def tail(log: Path, lines: int = 30) -> str:
    try:
        return "\n".join(log.read_text(errors="replace").splitlines()[-lines:])
    except OSError:
        return "(no log)"


def start(command: Sequence[str], *, cwd: Path, env: dict[str, str], log: Path) -> subprocess.Popen[bytes]:
    handle = log.open("wb")
    # A new session per server, so teardown can stop the whole process group (npx -> node -> vite).
    return subprocess.Popen(  # fixed developer commands, no shell  # noqa: S603  # nosec B603
        command, cwd=cwd, env=env, stdout=handle, stderr=subprocess.STDOUT, start_new_session=True
    )


def stop(process: subprocess.Popen[bytes] | None) -> None:
    if process is None or process.poll() is not None:
        return
    try:
        os.killpg(process.pid, signal.SIGTERM)
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)
        process.wait(timeout=5)
    except ProcessLookupError:
        pass


@contextmanager
def test_database(admin_url: str) -> Iterator[tuple[str, str]]:
    """Yield (migrator_url, app_url) for a fresh, marked, migrated database; drop it afterwards."""
    name = f"{dbadmin.TEST_PREFIX}e2e_{secrets.token_hex(4)}"
    migrator_password = secrets.token_urlsafe(24)
    app_password = secrets.token_urlsafe(24)
    dbadmin.bootstrap(admin_url, name, migrator_password=migrator_password, app_password=app_password, test_marker=True)
    try:
        base = make_url(admin_url).set(drivername="postgresql+psycopg", database=name)
        migrator_url = base.set(username="ascend_migrator", password=migrator_password).render_as_string(hide_password=False)
        app_url = base.set(username="ascend_app", password=app_password).render_as_string(hide_password=False)
        dbadmin.assert_test_database(migrator_url)
        dbadmin.upgrade(migrator_url)
        yield migrator_url, app_url
    finally:
        dbadmin.drop_test_database(admin_url, name)
        say(f"dropped {name}")


def _interrupt(*_: object) -> None:
    raise KeyboardInterrupt  # SIGTERM tears down like Ctrl-C


def parse_args(argv: Sequence[str]) -> argparse.Namespace:
    """Takes the runner's own option and passes everything else to `playwright test` unchanged and in order,
    so `npm run e2e -- --project=screens` works without a second `--`."""
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        usage="%(prog)s [--skip-build] [playwright args]",
        allow_abbrev=False,
    )
    parser.add_argument("--skip-build", action="store_true", help="reuse web/dist from an earlier build")
    options, rest = parser.parse_known_args(argv)
    options.playwright_args = [a for a in rest if a != "--"]
    return options


def main(argv: Sequence[str]) -> int:
    args = parse_args(argv)
    extra: list[str] = args.playwright_args

    admin_url = os.environ.get("ASCEND_TEST_ADMIN_URL")
    if not admin_url:
        say("ASCEND_TEST_ADMIN_URL is not set. Start docker-compose.test.yml and export it (see docs/TESTING.md).")
        return 2
    if make_url(admin_url).port == dbadmin.DEV_PORT:
        say("ASCEND_TEST_ADMIN_URL points at the development port; refusing.")
        return 2
    for port in (API_PORT, WEB_PORT):
        if not port_is_free(port):
            say(f"port {port} is busy; stop whatever uses it and run again.")
            return 2

    if not args.skip_build or not (WEB_DIR / "dist" / "index.html").exists():
        say("building the web app")
        build = subprocess.run([tool("npm"), "run", "build"], cwd=WEB_DIR, capture_output=True, text=True)  # noqa: S603  # nosec B603
        if build.returncode != 0:
            say("web build failed:\n" + "\n".join((build.stdout + build.stderr).splitlines()[-40:]))
            return build.returncode

    logs = Path(tempfile.mkdtemp(prefix="ascend-e2e-"))
    state_dir = logs / "state"
    state_dir.mkdir(mode=0o700)
    api: subprocess.Popen[bytes] | None = None
    web: subprocess.Popen[bytes] | None = None
    previous_sigterm = signal.signal(signal.SIGTERM, _interrupt)
    try:
        with test_database(admin_url) as (migrator_url, app_url):
            demo_password = secrets.token_urlsafe(18)
            engine = create_engine(migrator_url)
            try:
                seed.seed_identity(engine, Passwords("test"), demo_password)
            finally:
                engine.dispose()
            say("database ready: two demo tenants seeded")

            base_env = {k: v for k, v in os.environ.items() if not k.startswith("ASCEND_")}
            api_env = base_env | {
                "ASCEND_ENV": "test",
                "ASCEND_DATABASE_URL": app_url,
                "ASCEND_COOKIE_SECURE": "true",
                "ASCEND_ARGON2_PROFILE": "test",
                "ASCEND_ALLOWED_ORIGINS": f'["{BASE_URL}"]',
                "ASCEND_RATE_LIMIT_NAMESPACE": "e2e",
                # One loopback address signs in for every test: raise the per-network buckets for this run.
                "ASCEND_LOGIN_NETWORK_LIMIT": "1000",
                "ASCEND_LOGIN_NETWORK_FAILURE_LIMIT": "200",
                "ASCEND_LOGIN_EMAIL_LIMIT": "60",
                "ASCEND_SENSITIVE_LIMIT": "120",
                "ASCEND_POOL_SIZE": "5",
            }
            api = start(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "--factory",
                    "ascend_api.main:app_factory",
                    "--host",
                    HOST,
                    "--port",
                    str(API_PORT),
                    "--no-access-log",
                ],
                cwd=API_DIR,
                env=api_env,
                log=logs / "api.log",
            )
            wait_for(f"http://{HOST}:{API_PORT}/api/health", api, logs / "api.log")
            say(f"API on {HOST}:{API_PORT}")

            web_env = base_env | {"ASCEND_API_URL": f"http://{HOST}:{API_PORT}"}
            web = start(
                [tool("npx"), "vite", "preview", "--host", HOST, "--port", str(WEB_PORT), "--strictPort"],
                cwd=WEB_DIR,
                env=web_env,
                log=logs / "web.log",
            )
            wait_for(f"{BASE_URL}/", web, logs / "web.log")
            say(f"web app on {BASE_URL}")

            test_env = base_env | {
                "ASCEND_E2E_BASE_URL": BASE_URL,
                "ASCEND_E2E_PASSWORD": demo_password,
                "ASCEND_E2E_STATE_DIR": str(state_dir),
                "ASCEND_E2E_SCREENSHOTS": os.environ.get("ASCEND_E2E_SCREENSHOTS", ""),
            }
            command = [tool("npx"), "playwright", "test", "--trace", "off", *extra]
            result = subprocess.run(command, cwd=WEB_DIR, env=test_env)  # the developer's own arguments  # noqa: S603  # nosec B603
            if result.returncode != 0:
                say(f"browser suite failed; API log tail:\n{tail(logs / 'api.log')}")
            return result.returncode
    except KeyboardInterrupt:
        say("interrupted")
        return 130
    finally:
        stop(web)
        stop(api)
        signal.signal(signal.SIGTERM, previous_sigterm)
        shutil.rmtree(logs, ignore_errors=True)  # session states and logs of this run only


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
