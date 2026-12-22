# Testing

Every check below runs locally at no cost. Commands are run from the folder named in each heading; `ASCEND-STUDY-V3/` is the project root.

## All gates at once

From the project root, with the test database running and `ASCEND_TEST_ADMIN_URL` exported:

```bash
bash scripts/ci_local.sh
```

It runs every check in this document in order and stops at the first failure (decision D-033). It takes a few minutes, mostly the backend suite, the build and the browser suite. The two dependency audits need network access, and so does the first secret scan on a new machine.

## One-time setup

From the project root:

```bash
python3.13 -m venv .venv
.venv/bin/pip install -r api/requirements-dev.txt
cd web && npm ci
```

Chromium for the browser suite comes from Playwright 1.63 (`npx playwright install chromium` on a new machine).

The secret scan needs Go 1.24 or later the first time: it builds gitleaks 8.30.1 from source into the git-ignored `.tools/bin` (D-043).

## The test database

Tests use a throwaway PostgreSQL 17 cluster that is separate from development (decision D-004): compose project `ascend-v3-test`, port **55433** on 127.0.0.1, network `ascend_v3_test_net`, and data in tmpfs, so stopping it erases everything.

From the project root:

```bash
export ASCEND_TEST_PG_PASSWORD="$(python3 -c 'import secrets; print(secrets.token_hex(16))')"
docker compose -f docker-compose.test.yml up -d --wait
export ASCEND_TEST_ADMIN_URL="postgresql://ascend_test_admin:${ASCEND_TEST_PG_PASSWORD}@127.0.0.1:55433/ascend_test_admin"
```

The compose file has no default password (SEC-021): it refuses to start until `ASCEND_TEST_PG_PASSWORD` is set. Use a throwaway value, never a real password. Stop the cluster with `docker compose -f docker-compose.test.yml down`.

Safety rules the suites enforce (spec 28):

- **Opt-in only.** Without `ASCEND_TEST_ADMIN_URL` the backend and browser suites stop at once. There is no fallback database.
- **Never development.** A URL on the development port (55432) is refused.
- **Only the test cluster.** The test cluster starts with `-c ascend.test_cluster=on`. Before it creates or re-keys any role, the bootstrap checks that the server carries this marker. Only the server's start command can set it, so a URL that points at a development or staging cluster on any port changes nothing (SEC-014). Tests check that the refusal happens before any role is touched (`api/tests/test_dbadmin.py`).
- **No inherited privileges.** The bootstrap refuses to re-key `ascend_app` or `ascend_migrator` while either belongs to another role, for example `pg_read_all_data`, which would bypass the migrations' grants. A test checks that the runtime roles belong to no role after migration.
- **A fresh database per run**, with a random name and random role passwords, dropped at the end even after a failure. Migrations and downgrades also require the database comment that the bootstrap writes, on top of the server marker.
- **Run the backend suite and the browser suite one after the other, never together.** Both re-key the cluster-wide `ascend_*` roles of the test cluster, and the browser suite needs ports 8765 and 4173.
- The old project (`../ascend`, the ARGON app) is never changed, and its containers and database are never started, stopped or contacted. Its own `npm run lint` and `npm test` are run read-only at checkpoints, to show nothing here broke it.
- Row-level security is only ever tested on PostgreSQL. SQLite is not used as evidence for it.

## Backend (`api/`)

| Check | Command |
| --- | --- |
| Tests (real PostgreSQL, RLS, RBAC, sessions, CSRF, rate limit, audit) | `../.venv/bin/python -m pytest` |
| Lint and format | `../.venv/bin/ruff check . && ../.venv/bin/ruff format --check .` |
| Types (strict) | `../.venv/bin/mypy` |
| Security lint | `../.venv/bin/bandit -q -c pyproject.toml -r ascend_api` |
| Known vulnerabilities in installed packages | `../.venv/bin/pip-audit` |

Pytest runs quietly (`-q` is in the project settings): a dot per test, failures in full, then the count. Another `-q` on the command line hides the count.

## Web app (`web/`)

| Check | Command |
| --- | --- |
| Types | `npm run typecheck` |
| Lint (no warnings allowed) | `npm run lint` |
| Format | `npm run format:check` |
| Unit and component tests (Vitest, jsdom), including token contrast, motion, NOVA and the token export | `npm test` |
| API contract is current (OpenAPI file and generated types) | `npm run api:contract -- --check` |
| Production build | `npm run build` |
| Known vulnerabilities | `npm audit` |
| Browser suite (needs the test database) | `npm run e2e` |

## Browser suite

`npm run e2e` calls `scripts/e2e_stack.py`, which:

1. builds the app (pass `--skip-build` to reuse `web/dist`);
2. creates a throwaway database, migrates it and seeds the two demo institutes with a password generated for this run only;
3. starts the API on 8765 and `vite preview` of the production build on 4173, with secure cookies left on;
4. runs `playwright test --trace off` with any arguments you add;
5. stops both servers and drops the database.

Arguments go straight to Playwright, for example:

```bash
npm run e2e -- --project=desktop
```

```bash
npm run e2e -- --skip-build e2e/auth.spec.ts
```

Projects: `setup` signs in each demo account once; `desktop` (Chromium at 1280 × 800) runs the auth, accessibility, security and layout specs; `phone` (Chromium emulating a Pixel 7) runs the auth and PWA specs; `screens` takes the review captures and exists only with `ASCEND_E2E_SCREENSHOTS=1`.

| Spec | What it proves |
| --- | --- |
| `auth.spec.ts` | Sign-in opens in Arabic right to left and survives a reload and a new tab; the session lives only in an HttpOnly cookie and web storage holds only theme and language; a wrong password creates no session and does not say which part was wrong; a teacher in two institutes chooses one; sign-out ends the session on the server; a password change on another device ends the session here; someone added with a temporary password must choose their own before any other screen or API call opens, and afterwards only the new password works |
| `security.spec.ts` | CSP, `nosniff`, `Referrer-Policy` and `Permissions-Policy` headers; no CSP violation through sign-in, a settings save and its toast; the API refuses a state-changing request from another origin |
| `a11y.spec.ts` | axe on every screen of the slice: both themes, 360, 768 and 1280 px, no serious or critical findings |
| `layout.spec.ts` | Layout that jsdom cannot measure: no sideways scrolling at 360 px in Arabic and English, compact review rows, one solid accent, switch direction, the plan card's height, the institute name shown once |
| `pwa.spec.ts` | The manifest describes an installable Arabic app with regular and maskable icons; offline, the app opens from the cache (fonts included, no `/api/` entry), says it is offline, and recovers when the network returns |
| `design-system.spec.ts` | On `/design-system`: the five glass grades blur and show through, and turn opaque in low performance mode, with more contrast and under forced colours; NOVA's thirteen states have their own names, move a set number of times and keep still under reduced motion; axe in both themes at 360 and 1280 px; every line of text at 4.5:1 over what is actually painted, measured by the Visual Quality Auditor (`visual-quality.ts`), which must also catch planted unreadable text; a loading button comes back |
| `screens.spec.ts` | Review screenshots, see `docs/design/DESIGN-DIRECTION.md` |

A skipped test is not a pass. `forbidOnly` fails the run if a focused `test.only` is left in, `retries: 0` means a flaky test fails instead of passing on a second try, and skipped tests are reported as skipped.

What the browser suite does **not** prove yet:

- Installing the app and signing in on a real phone. Playwright's phone sizes are evidence of responsive layout only (spec 19). BLOCKED until a device is available.
- The prompt that offers a new version of the app. It is built (`web/src/pwa/UpdatePrompt.tsx`) but no test publishes a second build to an open page yet (NOT VERIFIED, planned for T15).

## Secret scan

From the project root:

```bash
bash scripts/secret_scan.sh
```

It scans every commit that touched `ASCEND-STUDY-V3`, then a copy of every file git would commit, so ignored local files such as `.env` are left alone. Findings are printed with their values redacted and the script exits 1.

A real secret found in a commit stays in that commit: rotate it first, then remove it from the code. Add a fingerprint to `.gitleaksignore` only for a value that was never a real secret, with the reason above it (D-043).

## Project scripts (`scripts/`)

From the project root:

| Check | Command |
| --- | --- |
| Tests (governance verifier, browser-suite runner arguments) | `.venv/bin/python -m pytest scripts/` |
| Lint and types, with the API's settings | `cd api && ../.venv/bin/ruff check --config pyproject.toml ../scripts && ../.venv/bin/mypy ../scripts/*.py` |
| Governance records (spec 27) | `.venv/bin/python scripts/verify_toolchain_governance.py` |
| Resource gate before heavy work (spec 16) | `.venv/bin/python scripts/resource_check.py` |

Run ruff for `scripts/` from `api/` with `--config pyproject.toml`. From anywhere else ruff falls back to another configuration and classifies the `ascend_api` imports differently.
