# Requirements traceability

Each requirement from `docs/SPEC.md`, its acceptance check, the evidence, and its status (spec 22 and 31).

| Status | Meaning |
| --- | --- |
| PASS | Built, and a test or a recorded run proves it. |
| FAIL | Built, but a check shows it does not meet the requirement. |
| NOT IMPLEMENTED | Not built yet. The planned task is named. |
| NOT VERIFIED | Built, but nothing proves it yet, or it waits for Zain's acceptance. |
| BLOCKED | Cannot be done or proved in this environment. The blocker is named. |
| DEFERRED | Postponed on purpose, with the reason. |

**Release rule (spec 31):** the release cannot close while any mandatory row is FAIL, BLOCKED or NOT VERIFIED.

Last updated at the T04 code checkpoint (2026-12-22); the Figma half of T04 is still open. The commands behind every "test" below are in `docs/TESTING.md`; `bash scripts/ci_local.sh` runs all of them.

Task numbers follow the V5 plan in `docs/BUILD-STATE.json` (D-034). Requirements that the V5 brief adds to this list are traced here as their tasks land, starting with T04.

## Foundation and project protection (spec 2, 17, 19, 20, 26, 27)

| Requirement | Acceptance check | Evidence | Status |
| --- | --- | --- | --- |
| New isolated workspace | Own folder, compose projects, ports, volumes and networks | `ASCEND-STUDY-V3/`, D-001, D-004 | PASS |
| Old project untouched | Nothing changed outside `ASCEND-STUDY-V3` except the root `tsconfig.json` exclusion (D-002); the ARGON app's own lint and tests still pass | `ci_local.sh` step "old project untouched"; root `npm run lint` (tsc, exit 0) and `npm test` (13 of 13 passed, as in T01) re-run read-only at the T03b checkpoint | PASS |
| Old containers never touched | Only `ascend-v3-*` containers are started | `docker ps` shows only `ascend-v3-test-postgres-test-1` | PASS |
| lint, test, build and pytest pass | All green | `ci_local.sh` run at this checkpoint | PASS |
| Local CI gates | One command runs every gate | `scripts/ci_local.sh` (D-033). Missing at T01 and T02 although D-016 claimed it | PASS since T03 |
| GitHub Actions | Prepared, external run only with approval | Not created (D-033) | DEFERRED (needs Zain's approval to run CI outside this machine) |
| docs: DECISIONS, PHASE-MAP, REFERENCES, SECURITY, PERFORMANCE | Present and true | All five in `docs/`. SECURITY and PERFORMANCE were added in T03 | PASS |
| Real tool inventory | Names that exist on disk, not historical counts | `scripts/inventory_tools.py`, `docs/governance/skills-inventory.json` | PASS |
| Resource gate | Heavy work refused below 1.5 GiB free memory | `scripts/resource_check.py`, first step of `ci_local.sh` | PASS |
| Build state kept current | `docs/BUILD-STATE.json` updated after each task | `scripts/build_state.py` | PASS |
| Governance records | Registry, routing, agents, repositories, usage log and coverage; fabricated or cross-task evidence refused | `docs/governance/`, `scripts/verify_toolchain_governance.py` and its 7 tests | PASS |
| Zero cost | No paid provider, API, SaaS, template or asset; no AGPL in the core | `docs/REFERENCES.md` (licence census) | PASS |

## Identity, roles and tenancy (spec 3, 14, 19, 28)

| Requirement | Acceptance check | Evidence | Status |
| --- | --- | --- | --- |
| Tenants, users, memberships, sessions, audit events, settings | Migrations apply and roll back on a marked database | `test_migrations.py` | PASS |
| Argon2id passwords | OWASP minimum or better; stored format pinned; outdated hashes upgraded at sign-in | `test_security_units.py`, `test_auth_hardening.py` | PASS |
| Sign-in never exposes a password hash | The database hands out a challenge, never a hash; any SQL as the app role gets no hash and no session without the password (SEC-004) | `test_auth_hardening.py`, D-037 | PASS |
| Passwords an administrator sets are replaced first | Until changed: own session, password change and sign-out only; the new password differs from the old one and from the email (SEC-003) | `test_auth_hardening.py`, `ChangeTemporaryPasswordPage.test.tsx`, `auth.spec.ts`, `a11y.spec.ts`, D-039 | PASS |
| Session cookie: HttpOnly, Secure, SameSite, Path=/ | Flags present; only SHA-256 stored | `test_auth_flow.py`, `auth.spec.ts` | PASS |
| 7 days idle, 30 days absolute, rotation at sign-in, institute selection and password change, revocation at sign-out and on password or permission change | Each tested | `test_auth_flow.py`, `test_auth_hardening.py`, `auth.spec.ts` | PASS |
| CSRF double-submit and Origin check | Missing token, foreign origin and missing origin refused | `test_auth_flow.py`, `test_http_hardening.py`, `security.spec.ts` | PASS (SEC-006 fixed: every unsafe method on every path, whatever the root path) |
| Rate limit with a shared store | Two API processes share the limit; one network cannot lock out another; IPv6 grouped by /64; a ceiling per account below the database's own; password change held to the same buckets; tripped buckets logged | `test_rate_limit.py`, `test_auth_hardening.py`, D-038 | PASS |
| RBAC on every endpoint, allowed and denied | Each route tested for each role | `test_rbac_matrix.py` (hand-written matrix of all 16 routes, compared with the routes the app serves; a deliberate wrong grant made it fail), `test_members.py`, D-046 | PASS |
| RLS on every tenant table, FORCE, transaction-scoped context | Cross-tenant read, write, delete and references refused; no context means no rows; no leak across pooled connections | `test_db_security.py` (21 tests), `test_auth_hardening.py` (session-derived context) | PASS |
| Role rules in the database too | Only managers see other members; only owners touch owner rows; an audit row names its caller; module tables name the roles that write them (SEC-017) | `test_auth_hardening.py`, `test_db_security.py`, D-042, D-047 | PASS |
| App role not SUPERUSER, no BYPASSRLS, owns nothing; separate migration role | Checked in the database | `test_db_security.py` | PASS |
| Narrow, reviewed SECURITY DEFINER functions | `search_path` pinned, EXECUTE not public, and the app role cannot misuse them | `test_db_security.py`, `test_auth_hardening.py` | PASS (SEC-004 fixed, D-037) |
| No passwords or tokens in logs | Nothing secret logged, including on errors | `test_security_units.py` (log filter, tracebacks), `test_db_security.py` (`test_database_errors_never_carry_bound_parameters`) | PASS (SEC-008 fixed) |
| Audit events | Member and role changes audited, tenant-scoped, append-only | `test_members.py`, `test_db_security.py`, `test_auth_hardening.py` | PASS (SEC-015 fixed: rate-limit hits are logged once per window) |
| No public registration; first owner from a CLI with a hidden prompt | No password argument; password from a hidden prompt or the environment | `test_cli.py` | PASS |
| Pydantic and Zod validation | Unknown fields refused; forms validated | `test_errors_headers.py`, `test_http_hardening.py`, `settings-form.test.ts`, `password-rules.test.ts`, `LoginPage.test.tsx` | PASS |
| PostgreSQL test isolation | Separate temporary database, limited role, own port, project and network, explicit opt-in, identity and marker checked before migrations, no fallback | `conftest.py`, `test_migrations.py`, `test_dbadmin.py` | PASS (SEC-014 fixed: the server marker is checked before any role is touched) |
| SQLite is not RLS evidence | RLS tested only on PostgreSQL | No SQLite anywhere | PASS |
| Secrets only in environment variables; `.env.example` without real values | No secret in the repository | `.env.example`, `docker-compose.test.yml` (no default password), secret scan | PASS (SEC-021 fixed) |
| gitleaks in CI | Secret scanning runs with the gates | `scripts/secret_scan.sh` run by `ci_local.sh`: history and working tree; a planted token failed it (D-043) | PASS (local gates; hosted CI DEFERRED with D-033) |
| Synthetic data only | Reserved `.invalid` addresses; passwords generated per run | `test_seed.py`, D-005, D-026 | PASS |
| Open security findings closed | SEC-001 to SEC-022 | `docs/SECURITY.md` | DEFERRED (21 of 22 fixed with evidence; SEC-007 waits for invitations in T13, D-045) |

## First vertical slice: install, phone sign-in, demo data (spec 15, 19)

| Requirement | Acceptance check | Evidence | Status |
| --- | --- | --- | --- |
| Installable, opens standalone | Manifest with name, start URL, `display: standalone`, regular and maskable icons; service worker | `pwa.spec.ts` | PASS for the manifest and service worker |
| Installed and opened on a real phone | Install from the browser, open standalone | No phone in this environment | BLOCKED (needs a real device; Playwright is responsiveness evidence only) |
| Phone sign-in, session survives closing and reopening the app | Sign in on a phone; reopen | `auth.spec.ts` on the emulated Pixel 7: survives a reload and a new tab | PASS (emulated); real device BLOCKED |
| HTTPS for the phone trial; Secure cookies stay on | Cookies keep `Secure` in every test run | `scripts/e2e_stack.py` (`ASCEND_COOKIE_SECURE=true`) | PASS (the HTTPS phone trial itself is BLOCKED with the device) |
| Arabic RTL correct | `lang="ar"`, `dir="rtl"`, mirrored layout | `auth.spec.ts`, `layout.spec.ts`, screenshots | PASS |
| Demo accounts in two institutes | Two tenants, every role, one shared teacher | `test_seed.py`, `auth.spec.ts` (institute chooser) | PASS |
| Front end and back end really integrated | Browser suite runs against the real API, the production build and PostgreSQL; no mocks | `scripts/e2e_stack.py`, D-031 | PASS |
| Offline shell; no API data in the service-worker cache | Opens offline, says so, recovers; no `/api/` entry | `pwa.spec.ts`, D-025 | PASS |
| Update prompt | A new version is offered, not forced | `UpdatePrompt.tsx`; no test yet | NOT VERIFIED (T15) |
| Contrast test | Every token pair meets WCAG AA in both themes | `contrast.test.ts`, `tokens.test.ts` | PASS |

## Design, motion and language (spec 9, 10, 11)

| Requirement | Acceptance check | Evidence | Status |
| --- | --- | --- | --- |
| Tokens defined once | One token file; Tailwind's palette removed | `tokens.css`, `styles.css`, `docs/DESIGN-SYSTEM.md` | PASS |
| Accent about 10 % of the screen; one solid accent per screen | Measured on settings | `layout.spec.ts` | PASS |
| Glow only in the background | Fixed background layer, never on cards | `styles.css` (`.aurora-backdrop`) | PASS |
| Colour never the only carrier of meaning | Status has icon and text | `Banner.tsx` | PASS |
| Forbidden libraries (MUI, Ant, Chakra, whole Magic UI or Aceternity) | Not installed | `web/package.json` | PASS |
| A new visual proposal shown before the look is fixed | Zain accepts the look | `docs/design/DESIGN-DIRECTION.md`, 13 screenshots; D-013 OPEN | NOT VERIFIED (awaiting Zain) |
| Figma map of screens and flows | In Figma, or the blocker recorded | The file holds foundations, NOVA, components and Home on desktop (D-035); flows and the other reference screens are T04 work | NOT IMPLEMENTED (T04) |
| ADE represented locally | Documented token file and rules; the values Figma uses come from the code | `docs/DESIGN-SYSTEM.md`, `docs/design/tokens.json` guarded by `token-export.test.ts` (D-054) | PASS |
| Accessibility | axe: no serious or critical finding on every screen, both themes, 360, 768 and 1280 px; text over glass measured against what is painted | `a11y.spec.ts`, `design-system.spec.ts` (D-053) | PASS (screens of this slice and the design system) |
| Motion tokens and reduced motion | Durations and easing as tokens; reduced motion from the OS or settings | `tokens.css`, `motion.ts`, `motion.test.ts`, settings | PASS |
| Full motion system (micro, component, screen transitions) | Each level used and tested | Micro (press, colour), NOVA and the celebration tokens are in; component and screen transitions arrive with the app shell | NOT IMPLEMENTED (T05) |
| Arabic first, i18next, logical CSS, verb-first buttons | All strings translated; no left or right properties | `src/i18n/*.json`, `layout.spec.ts`, screenshots | PASS |
| English left to right works | Same screens in English | `layout.spec.ts`, screenshots | PASS |
| Design System page with every component | A page in the app | `/design-system` (D-051): materials, colour, type, motion, depth, every component and NOVA; `design-system.spec.ts` | PASS |

## V5 art direction (V5 sections 8 to 11, 18, 19, 28)

| Requirement | Acceptance check | Evidence | Status |
| --- | --- | --- | --- |
| Palette and semantic accents (Champagne Gold, Warm Coral, Peach, Emerald, Rose, Electric Sky); a warm Day and a deep Twilight | Every accent as a token in both themes; text pairs at 4.5:1 | `tokens.css`, `tokens.test.ts`, D-048 | PASS |
| Subject worlds and colour roles | Each subject and each meaning names a token | `tokens.css` (`--world-*`, roles), `tokens.test.ts` | PASS |
| Living Liquid Glass: five grades, legible text, low-cost fallbacks | Blur and translucency in a browser; opaque without `backdrop-filter`, in low performance mode, with more contrast; plain under forced colours; text at 4.5:1 over what is painted | `Surface.test.tsx`, `tokens.test.ts`, `design-system.spec.ts`, D-049 | PASS |
| Art Direction Engine | Values in code; Figma takes them from a generated file | `tokens.css`, `motion.ts`, `tokens.json`, D-054 | PASS |
| Motion Engine | 110, 180 and 240 ms with the brief's curve; nothing loops forever; reduced motion; adaptive by device | `motion.ts`, `motion.test.ts`, `apply-settings.test.tsx`, `design-system.spec.ts`, D-050 | PASS |
| Visual Quality Auditor | Measured checks of what a screen shows | Painted contrast (`visual-quality.ts`, D-053); comparison of screens with Figma is open | NOT VERIFIED (T04, Figma) |
| Microinteraction System | Press, loading and toggle states, tested | Button press and loading, `Toggle`; `design-system.spec.ts` | NOT VERIFIED (more states with T05) |
| Emotion Design System | Colour roles and NOVA's states tied to real moments | Roles and NOVA in code; their use in screens comes with T05 onwards | NOT IMPLEMENTED (T05) |
| Design DNA, Visual Storytelling | Weights of the brief visible in the reference screens | Reference screens are T04 Figma work; screens in code from T05 | NOT IMPLEMENTED (T04, T05) |
| Spatial Experience, 3D Asset Library | One heavy scene at a time, 2D fallback | Not built | NOT IMPLEMENTED (T06) |
| Gamification Experience | Calm, honest rewards | Not built | NOT IMPLEMENTED (T12) |
| Interactive Learning Engine | Labs and simulations | Not built | NOT IMPLEMENTED (T07, T08) |
| NOVA: thirteen states, reduced motion, hidden in focus mode, no fake celebration | Each state its own face and name; finite movement; still and hidden | `Nova.tsx`, `Nova.test.tsx`, `design-system.spec.ts`, D-052 | PASS (code); the Figma set has 11 states (T04) |
| Low resources: no heavy effects on a weak device | Low performance mode turns itself on | `motion.ts` (`resolvePerformance`), `apply-settings.test.tsx` | PASS |
| Figma: foundations, variables, components, NOVA, motion, flows, accessibility, five reference screens in desktop and mobile, Day and Twilight | Node ids and screenshots | Foundations, NOVA (11 states), basic components and Home on desktop exist (D-035) | NOT IMPLEMENTED (T04, in progress) |

## Screens and flows (spec 29)

| Screen | Evidence | Status |
| --- | --- | --- |
| Sign-in | `auth.spec.ts`, `LoginPage.test.tsx`, `a11y.spec.ts` | PASS |
| Session ended | `RootLayout.test.tsx`, `auth.spec.ts`, `a11y.spec.ts` | PASS |
| Choose your own password | `ChangeTemporaryPasswordPage.test.tsx`, `auth.spec.ts`, `a11y.spec.ts` | PASS |
| Access denied | `AccessDeniedPage.tsx` exists; no test | NOT VERIFIED (T04) |
| Institute chooser | `TenantChooserPage.test.tsx`, `auth.spec.ts`, `a11y.spec.ts` | PASS |
| Install | `InstallCard.tsx` exists; no test; real install BLOCKED | NOT VERIFIED |
| Network status | `pwa.spec.ts` (offline notice) | PASS |
| Settings | `SettingsPage.test.tsx`, `settings-form.test.ts`, `layout.spec.ts`, `a11y.spec.ts` | PASS |
| Error and recovery | `RouteError.tsx` exists; no test | NOT VERIFIED (T04) |
| Page not found | `a11y.spec.ts` | PASS |
| Design system | `design-system.spec.ts` | PASS |
| M1 to M10 screens | Not built | NOT IMPLEMENTED (T05 to T14) |

## Performance (spec 16)

| Requirement | Evidence | Status |
| --- | --- | --- |
| Initial JS under 200 KB gzip | `npm run size`: 162.1 KB; `docs/PERFORMANCE.md` | PASS |
| Real numbers recorded | `docs/PERFORMANCE.md` | PASS |
| LCP under 2.5 s, INP under 200 ms, CLS under 0.1 | Not measured | NOT VERIFIED (T15) |
| Heavy tasks one at a time; memory gate | `scripts/resource_check.py`, `ci_local.sh` runs sequentially | PASS |

## Later work (spec 19, 31)

| Group | Status |
| --- | --- |
| Academic core: seven subjects, M1 Home bento, full shell, component library, empty, loading and error states | NOT IMPLEMENTED (T04, T05) |
| Materials: PDF upload (type, size, traversal, no PDF JavaScript), viewer, search with sources; M2 study environment | NOT IMPLEMENTED (T10, T09) |
| Learning engine (ten steps in V5, answer never shown before an attempt), simulation engine, Switching simulation | NOT IMPLEMENTED (T07, T09) |
| Exams: server-owned time and score, idempotent saves, no duplicate submission, offline shows unconfirmed answers | NOT IMPLEMENTED (T11) |
| Planner, memory and spaced review (property-based tests), calm gamification | NOT IMPLEMENTED (T12) |
| Teacher and institution studio; full RBAC matrix for four roles | NOT IMPLEMENTED (T13) |
| Remaining simulations, knowledge graph, 3D with 2D fallback; SQL sandbox; VB and Windows simulations that run no real commands | NOT IMPLEMENTED (T06, T08) |
| CORTEX rules and explained recommendations, no paid AI | NOT IMPLEMENTED (T14) |
| Release: PWA hardening, Lighthouse, OWASP ASVS review, Windows runbook, backup and restore, phone PWA guide, ERD, role guide, known limitations, deployment plan (no deployment) | NOT IMPLEMENTED (T15) |
