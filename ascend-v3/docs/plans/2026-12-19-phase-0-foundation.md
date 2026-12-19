# Phase 0 — Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An empty but fully gated ASCEND V3 workspace in `ascend-v3/`: every quality and security gate runs and passes on a skeleton API and web app, against a real Postgres 17.

**Architecture:** Modular monolith. `api/` (FastAPI, one package `ascend_api` with `core/` and ten `modules/`), `web/` (Vite + React feature folders), `scripts/` (stdlib-only Python tooling: resource gate and the gate runner), `docs/`. One runner, `scripts/verify.py`, runs every gate in sequence; CI calls the same runner.

**Tech Stack:** Python 3.13, FastAPI, SQLAlchemy 2, Alembic, psycopg 3, Pytest, Ruff, mypy; Node 22, Vite 8, React 19, TypeScript 6.0 (strict), Vitest 5, Testing Library, axe-core, ESLint 10, Prettier, i18next; Postgres 17 in Docker; gitleaks, semgrep, bandit, pip-audit, npm audit, osv-scanner.

**Spec:** `ASCEND_BUILD_PROMPT.txt` v3.1 (sections 2, 12, 13, 16–19, 22) and the approved plan in the session (workspace option B: folder `ascend-v3/` in this private repo).

## Global Constraints

- Workspace is `ascend-v3/` only. Old code (`ascend/`, `D:\ASCEND-STUDY-V21-CLEAN`) is read-only; a gate proves `ascend/` is unchanged.
- Arabic first: `lang="ar"` and `dir="rtl"` by default, English LTR switch. No literal UI text inside components (lint-enforced).
- Western digits (0-9) by default.
- Zero cost: free and open-source only, no AGPL in the core, every dependency recorded in `docs/REFERENCES.md` (license, cost, maintenance, size, phase).
- Libraries enter only in the phase that needs them. Phase 0 adds no Tailwind, router, PWA, state, query or 3D library.
- A skipped test is not a pass. A missing tool fails its gate. Never weaken a test to hide a defect.
- Secrets live in environment variables only; `.env` is git-ignored; `.env.example` has no real values.
- Resource gates before heavy work: ≥ 1.5 GiB free RAM, ≥ 5 GiB free disk. Heavy tasks run one at a time.
- Postgres for development: compose project `ascend-v3`, image `postgres:17`, bound to `127.0.0.1:55432`, volume `ascend_v3_pgdata`.
- Push only to `claude/happy-volta-0qqx1c`. No main, no PR, no deploy. The CI workflow runs on manual trigger only.

## Review Focus

1. A fresh clone on Zain's Windows laptop: `npm` is `npm.cmd`, the disk to check is `C:` → `test_resolve_tool_uses_which` and `test_windows_checks_c_drive` (Task 1 and Task 6).
2. `.env` missing or Postgres down: gates must fail with a sentence that says what to do, not a stack trace → `test_missing_admin_url_message_says_what_to_set` (Task 3).
3. A failed DB test must not leave throwaway databases behind → `test_throwaway_database_is_dropped` (Task 3).
4. Generated or test-fixture files (semgrep fixtures, `dist/`) must not trip the scanners or Vitest 5's narrower default excludes → explicit `include`/`exclude` and `--exclude` (Tasks 4 and 5).
5. A literal Arabic string slipping into JSX → `no-jsx-literals` RuleTester cases with Arabic text (Task 4).

---

### Task 1: Workspace skeleton and resource gate

**Files:**
- Create: `ascend-v3/README.md`, `ascend-v3/.gitignore`, `ascend-v3/.env.example`, `ascend-v3/scripts/pyproject.toml`, `ascend-v3/scripts/resource_check.py`
- Test: `ascend-v3/scripts/tests/test_resource_check.py`

**Interfaces:**
- Produces: `MIN_RAM_BYTES = 1_610_612_736` (1.5 GiB), `MIN_DISK_BYTES = 5_368_709_120` (5 GiB); `evaluate_gates(ram_available: int, disk_free: dict[str, int]) -> list[str]` (failure sentences, empty means pass); `disk_paths(platform: str, workspace: Path) -> list[Path]` (workspace, plus `C:\` on `win32`); `read_ram_available() -> int`; `main(argv: list[str] | None = None) -> int`.

- [ ] **Step 1:** Tests: `test_passes_at_exact_minimums`, `test_fails_below_ram_with_numbers_in_message` (message names free GiB and the 1.5 GiB floor), `test_fails_for_each_disk_below_floor`, `test_windows_checks_c_drive`, `test_linux_checks_workspace_only`.
- [ ] **Step 2:** Run `python -m pytest scripts/tests -q` → FAIL (module missing).
- [ ] **Step 3:** Implement with stdlib only: `/proc/meminfo` `MemAvailable` on Linux, `GlobalMemoryStatusEx` via `ctypes` on Windows, `shutil.disk_usage` for disks.
- [ ] **Step 4:** Tests pass; `python scripts/resource_check.py` prints the measured numbers and exits 0.
- [ ] **Step 5:** Commit.

### Task 2: Postgres 17 in Docker Compose

**Files:**
- Create: `ascend-v3/docker-compose.yml`

- [ ] **Step 1:** Compose file: top-level `name: ascend-v3`; service `postgres`, `image: postgres:17`, `POSTGRES_PASSWORD: ${ASCEND_PG_SUPERUSER_PASSWORD:?...}`, ports `127.0.0.1:55432:5432`, volume `ascend_v3_pgdata`, `pg_isready` healthcheck.
- [ ] **Step 2:** `docker compose up -d --wait` then `psql ... -c 'show server_version'` → `17.x`.
- [ ] **Step 3:** Commit.

### Task 3: API skeleton

**Files:**
- Create: `ascend-v3/api/pyproject.toml`, `requirements.txt`, `requirements-dev.txt`, `alembic.ini`, `migrations/env.py`, `migrations/script.py.mako`, `migrations/versions/.gitkeep`, `ascend_api/__init__.py`, `ascend_api/main.py`, `ascend_api/core/__init__.py`, `ascend_api/modules/{identity,academic,materials,learning,assessment,planner,memory,studio,simulation,cortex}/__init__.py`
- Test: `api/tests/test_health.py`, `api/tests/boundaries.py`, `api/tests/test_boundaries.py`, `api/tests/dbutil.py`, `api/tests/test_database.py`

**Interfaces:**
- Produces: `create_app() -> FastAPI`; `GET /api/v1/health` → `200 {"status": "ok"}`.
- Produces (tests): `find_violations(src_root: Path) -> list[str]`; rule: code under `modules/<a>/` may import `ascend_api.modules.<b>` (b ≠ a) only as `ascend_api.modules.<b>.service`; `core/` may not import `ascend_api.modules` at all; relative imports are resolved first.
- Produces (tests): `admin_url() -> str` reads `ASCEND_TEST_ADMIN_URL` (libpq form) and raises `RuntimeError` naming the variable and the compose command when unset; `throwaway_database() -> Iterator[str]` context manager creating `ascend_test_<hex>` and always dropping it.

- [ ] **Step 1:** Tests: `test_health_returns_ok`, `test_unknown_path_is_404`; boundary tests on a synthetic package in `tmp_path`: `test_flags_deep_import_from_other_module`, `test_allows_other_modules_service`, `test_allows_own_module_internals`, `test_flags_core_importing_modules`, `test_resolves_relative_imports`, plus `test_codebase_has_no_violations`; DB tests: `test_postgres_is_17_or_newer` (`server_version_num >= 170000`), `test_alembic_upgrade_head_on_throwaway_db`, `test_throwaway_database_is_dropped`, `test_missing_admin_url_message_says_what_to_set`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Alembic `env.py` reads `ASCEND_MIGRATION_DATABASE_URL`, `target_metadata = None` until Phase 1 adds models.
- [ ] **Step 4:** `pytest -q`, `ruff check .`, `ruff format --check .`, `mypy` all clean.
- [ ] **Step 5:** Commit.

### Task 4: Web skeleton

**Files:**
- Create: `ascend-v3/web/package.json`, `package-lock.json`, `index.html`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `eslint/no-jsx-literals.js`, `.prettierrc.json`, `.prettierignore`, `src/main.tsx`, `src/app/App.tsx`, `src/i18n/index.ts`, `src/i18n/ar.json`, `src/i18n/en.json`, `src/test/setup.ts`, `src/vite-env.d.ts`
- Create (section 13.1 folder map, empty until their phase): `web/src/{ds,sim-engine,api,pwa}/.gitkeep`, `web/public/.gitkeep`, `web/e2e/.gitkeep`, `web/src/features/README.md` (the ten feature folders and their M1–M10 owners)
- One Python virtual environment for `api/` and `scripts/`: `ascend-v3/.venv` (git-ignored)
- Test: `web/src/app/App.test.tsx`, `web/src/i18n/i18n.test.ts`, `web/eslint/no-jsx-literals.test.js`

**Interfaces:**
- Produces: `SUPPORTED_LANGUAGES = ['ar', 'en'] as const`; `type Language`; `createI18n(lng?: Language): i18n` (fresh instance, default `'ar'`); `applyDocumentLanguage(lng: Language, root?: HTMLElement): void` (`ar` → `rtl`, `en` → `ltr`); `<App i18n={...} />`.
- Produces: ESLint rule `local/no-jsx-literals` flags non-whitespace `JSXText` and string literals in `aria-label`, `title`, `alt`, `placeholder`.

- [ ] **Step 1:** Tests: `renders Arabic RTL by default`, `switches to English LTR`, `has no axe violations` (axe-core on the rendered tree), `applyDocumentLanguage sets lang and dir`, RuleTester valid (`{t('x')}`, whitespace) and invalid (`<p>مرحبا</p>`, `<p>Hello</p>`, `aria-label="close"`).
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement. `vitest` `include: ['src/**/*.test.{ts,tsx}', 'eslint/**/*.test.js']`.
- [ ] **Step 4:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` all clean; record gzip size of the initial JS.
- [ ] **Step 5:** Commit.

### Task 5: Security scanners

**Files:**
- Create: `ascend-v3/.semgrep/*.yml` with a same-name fixture per rule (`.ts` or `.py`) annotated `ruleid:` / `ok:`; `ascend-v3/.gitleaks.toml` (default rules, allowlist only `.semgrep/` fixtures if needed)

- [ ] **Step 1:** Rules and fixtures: `no-web-storage-tokens` (any `sessionStorage`; `localStorage.setItem` with a key other than `ascend.theme` / `ascend.lang`), `no-dangerous-html`, `no-eval`, `no-sql-string-building` (f-string, `%`, `.format` into `execute`/`text`), `no-tls-verify-off`.
- [ ] **Step 2:** `semgrep --test` on `.semgrep/` → all rule tests pass; `semgrep scan --config .semgrep --error --metrics=off api web/src scripts` → 0 findings.
- [ ] **Step 3:** gitleaks (`zricethezav/gitleaks:v8.30.1` pinned by digest) over `ascend-v3/` → no leaks; bandit, pip-audit, `npm audit --audit-level=high`, `osv-scanner` (offline databases) on both lockfiles → no high/critical.
- [ ] **Step 4:** Commit.

### Task 6: Gate runner and CI

**Files:**
- Create: `ascend-v3/scripts/verify.py`, `ascend-v3/scripts/tests/test_verify.py`, `.github/workflows/ascend-v3.yml` (repo root: GitHub only reads workflows there)

**Interfaces:**
- Consumes: every command from Tasks 1–5.
- Produces: `Gate(name: str, argv: list[str], cwd: Path)`; `resolve_tool(name: str) -> str | None` (via `shutil.which`); `run_gates(gates: list[Gate], run=subprocess.run) -> list[tuple[str, str]]` returning `(name, "PASS" | "FAIL")` for every gate (runs all, in order); `load_env_file(path: Path) -> dict[str, str]`; `main(argv) -> int` (non-zero if any gate fails).

- [ ] **Step 1:** Tests: `test_missing_tool_is_fail_not_skip`, `test_runs_every_gate_in_order_and_reports_each`, `test_exit_code_nonzero_when_any_gate_fails`, `test_resolve_tool_uses_which`, `test_load_env_file_ignores_comments_and_blanks`.
- [ ] **Step 2:** Run → FAIL. Implement. Run → PASS.
- [ ] **Step 3:** Gate list, in order: resource gate, old `ascend/` unchanged, scripts (ruff, mypy, pytest), API (ruff, ruff format, mypy, pytest, bandit, pip-audit), web (typecheck, lint, format, test, build, npm audit), semgrep test + scan, gitleaks, osv-scanner.
- [ ] **Step 4:** Workflow: `on: workflow_dispatch` only, Postgres 17 service, installs the same tools, runs `python scripts/verify.py`.
- [ ] **Step 5:** `python scripts/verify.py` → every gate PASS. Commit.

### Task 7: Docs

**Files:**
- Create: `ascend-v3/docs/DECISIONS.md`, `PHASE-MAP.md`, `REFERENCES.md`, `SECURITY.md`, `PERFORMANCE.md`, `API.md`, `TOOLS-INVENTORY.md`

- [ ] **Step 1:** Write each from measured facts only (numbers come from command output in this session).
- [ ] **Step 2:** Commit.

### Task 8: Verification and report

- [ ] **Step 1:** Fresh `python scripts/verify.py` run; save its output as evidence.
- [ ] **Step 2:** Independent review of the branch diff; fix what is real.
- [ ] **Step 3:** Commit, push to `claude/happy-volta-0qqx1c`, write the Phase 0 report (section 23) and stop for approval.
