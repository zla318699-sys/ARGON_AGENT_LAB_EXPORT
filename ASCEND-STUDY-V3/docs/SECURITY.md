# Security

**Where it stands (2026-12-21):** the identity, session, tenancy and web-client controls below are in place and covered by tests. A read-only review of the API found 22 issues: 1 High, 4 Medium, 11 Low, 5 informational, plus a list of weak tests. **All 22 are open.** They are the next task (T03b), and the app is not ready for real users until they are closed.

The full review is kept verbatim in `docs/security/API-AUDIT-2026-12-21.md`.

## Controls in place

| Control (spec 14 and 28) | How | Evidence |
| --- | --- | --- |
| Passwords | Argon2id, m = 64 MiB, t = 3, p = 2. Unknown accounts are checked against a dummy hash with the same cost | `test_security_units.py` (`test_password_round_trip_uses_argon2id`, `test_production_profile_meets_owasp_minimum`, `test_missing_user_still_runs_a_hash_and_fails`) |
| No public registration | The first owner is created by a CLI that reads the password from a hidden prompt; there is no password argument | `test_cli.py` |
| Session cookie | `__Host-ascend_session`: Secure, HttpOnly, SameSite=Lax, Path=/, no Domain. Only the SHA-256 of the 256-bit token is stored | `test_auth_flow.py` (`test_successful_login_sets_hardened_session_cookie`, `test_only_the_token_hash_is_stored`), `auth.spec.ts` |
| Session lifetime | 7 days idle, 30 days absolute, never extended past the absolute limit. Rotated at sign-in and institute selection. Revoked at sign-out, on password change, and on role, status or membership change | `test_auth_flow.py` (idle, absolute, rotation, revocation tests), `auth.spec.ts` (password change on another device) |
| Tokens never in web storage | Lint rule bans `localStorage` and `sessionStorage` outside the theme and language store | `eslint.config.js`, `auth.spec.ts` (`keeps the session in an HttpOnly cookie and only theme and language in web storage`) |
| CSRF | Double-submit cookie `__Host-ascend_csrf` (SameSite=Strict) and `X-CSRF-Token` header, compared in constant time, plus a required `Origin` (Referer fallback, `null` refused) | `test_auth_flow.py` (CSRF and origin tests), `security.spec.ts` (`the API refuses a state-changing request from another origin`) |
| Rate limiting | Stored in PostgreSQL, so every API process shares it. Sign-in is limited per address and per email; password change has its own bucket | `test_rate_limit.py` (`test_limit_is_shared_between_two_api_processes`) |
| Role-based access | Every `/api/v1` route declares exactly one permission; allowed and denied calls are tested per role | `test_rbac_matrix.py`, `test_members.py` |
| Tenant isolation (RLS) | ENABLE and FORCE row-level security on every tenant table; the tenant context lives only for one transaction; the app role is not a superuser, cannot bypass RLS and owns nothing; migrations use a separate role | `test_db_security.py` (18 tests, including pooled-connection leaks, cross-tenant read, write, delete and references, and missing or garbage context) |
| SECURITY DEFINER functions | `search_path` pinned, EXECUTE revoked from PUBLIC | `test_db_security.py` (`test_security_definer_functions_pin_search_path_and_are_not_public`) |
| Audit | Tenant events in `audit_events` (insert and select only for the app); sign-in events in a separate insert-only table | `test_members.py` (audit tests), `test_db_security.py` (`test_audit_events_are_append_only_for_the_app`) |
| Input validation | Pydantic with `extra="forbid"` on the API, Zod on the forms; one error envelope that does not echo input values | `test_errors_headers.py`, `settings-form.test.ts`, `LoginPage.test.tsx` |
| Web security headers | CSP with no inline script (D-024), `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, COOP | `security.spec.ts` (no CSP violation through sign-in, a save and a toast; a deliberately wrong hash was caught) |
| Offline cache | The service worker stores the app shell only; nothing under `/api/` | `pwa.spec.ts` |
| Test databases | Separate cluster on port 55433, refused on the development port, one throwaway database per run | `test_migrations.py`, `test_db_security.py` (`test_migrations_refuse_unmarked_databases`). The guard against pointing the tests at a non-test cluster is weaker than documented (SEC-014) |
| Dependencies | `pip-audit` and `npm audit`: no known vulnerabilities; `bandit`: no issues | Commands in `docs/TESTING.md` |
| Secrets | Settings come from `ASCEND_*` environment variables; `.env.example` has no real values; demo and test passwords are generated per run | `test_seed.py`, `scripts/e2e_stack.py` |

## Open findings (to fix in T03b)

Severity as given by the reviewer. Every fix starts with a failing test that reproduces the finding.

| ID | Severity | Finding | Status |
| --- | --- | --- | --- |
| SEC-001 | High | Request bodies have no size limit and are read before authentication | OPEN |
| SEC-002 | Medium | Sign-in limits let anyone lock out any account; IP keying is weak (IPv6, shared school NAT); password change is a separate guessing bucket | OPEN |
| SEC-003 | Medium | Passwords set by an admin never have to be changed; with accounts in two institutes, the first institute's admin can enter the second | OPEN |
| SEC-004 | Medium | The SECURITY DEFINER sign-in functions would give anyone running SQL as the app role every password hash and a session for any user | OPEN |
| SEC-005 | Medium (only behind a proxy) | `X-Forwarded-For` reads only the first header line and trusts any peer | OPEN |
| SEC-006 | Low | CSRF check and API headers test the raw path, so a configured root path switches them off | OPEN |
| SEC-007 | Low | Adding a member reveals whether the email has an account at another institute | OPEN |
| SEC-008 | Low | Database errors are logged with full SQL and bound parameters; a NUL byte in a field triggers it | OPEN |
| SEC-009 | Low | The "last owner" check can race | OPEN |
| SEC-010 | Low | Unsafe defaults: `env` defaults to development; production accepts the test Argon2 profile and plain-HTTP origins | OPEN |
| SEC-011 | Low | The email fingerprint in sign-in logs is an unsalted SHA-256 | OPEN |
| SEC-012 | Low | 500 responses carry no security headers | OPEN |
| SEC-013 | Low | Admin database connections drop TLS settings from the URL | OPEN |
| SEC-014 | Low | Test bootstrap re-keys cluster-wide roles before checking the server; the promised `ascend.test_cluster` marker is not checked | OPEN |
| SEC-015 | Low | Rate-limit hits are not written to the sign-in log | OPEN |
| SEC-016 | Low/Info | `seed-demo` has no production guard | OPEN |
| SEC-017 | Info | Role rules live only in Python, not in the database policies | OPEN |
| SEC-018 | Info | Error responses echo unexpected JSON keys | OPEN |
| SEC-019 | Info | `needs_rehash` is never called | OPEN |
| SEC-020 | Info | No trusted-host check and no HSTS | OPEN |
| SEC-021 | Info | The throwaway test cluster's default password is committed | OPEN |
| SEC-022 | Tests | Tests that cannot fail or that miss the real leaks (self-referential RBAC matrix, a tautology, skipped tables, missing cases) | OPEN |

## Records that currently overstate

Until T03b lands, these records say more than the code does:

- **D-016** says a CI workflow and `scripts/ci_local.sh` exist. Neither did: superseded by D-033.
- **D-018** says rate-limit hits are logged: they are not (SEC-015).
- **D-019** and the docstring of migration `0001` describe the definer functions as a security boundary for the app role: they are not one yet (SEC-004).
- **D-010** says the member API avoids exposing other institutes' users: the status code exposes them (SEC-007).
- The comment at the top of `docker-compose.test.yml` promises a server marker check that does not exist (SEC-014).
- **Secret scanning (gitleaks) in CI** is required by spec 14 and is not set up yet.
- **Web headers in production.** `vite preview` sends the web app's headers (`web/build/csp.ts`), and the built page carries the CSP as a meta tag. A production web server must send the same headers, including `frame-ancestors`, which a meta tag cannot set. That configuration belongs to the deployment plan (T12).
