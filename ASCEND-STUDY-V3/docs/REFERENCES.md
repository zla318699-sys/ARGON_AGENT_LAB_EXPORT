# References and dependency register

Every dependency is checked for licence, cost, maintenance and size before it is added (spec §11, §33).
All entries are free and open source. None needs an account, a credit card or a paid plan.
AGPL code is not allowed in the core (for example PyMuPDF is excluded; PDF text extraction uses `pypdf`).

Versions are exact pins. Licence data comes from each package's installed metadata (`importlib.metadata`), read on 2026-12-21.

## Backend runtime (`api/requirements.txt`)

| Package | Version | Licence | Why it is here | Notes |
|---|---|---|---|---|
| fastapi | 0.168.3 | MIT | HTTP API, dependency injection, OpenAPI | Fixed stack |
| starlette | 1.11.2 | BSD-3-Clause | ASGI toolkit under FastAPI | Transitive |
| uvicorn[standard] | 0.58.0 | BSD-3-Clause | ASGI server | |
| sqlalchemy | 2.1.10 | MIT | ORM and core SQL | Fixed stack |
| alembic | 1.20.1 | MIT | Migrations | Fixed stack |
| psycopg[binary] | 3.3.10 | LGPL-3.0-only | PostgreSQL driver | Used unmodified as a library; LGPL allows this. Also used to SCRAM-encrypt role passwords client-side |
| argon2-cffi | 25.1.0 | MIT | Argon2id password hashing | |
| pydantic | 2.14.4 | MIT | Validation | Fixed stack |
| pydantic-settings | 2.16.4 | MIT | `ASCEND_*` environment settings | |
| python-multipart | 0.0.37 | Apache-2.0 | Form/file uploads (PDF materials) | |
| pypdf | 7.4.2 | BSD-3-Clause | PDF validation and text extraction | Chosen instead of PyMuPDF (AGPL) |
| tzdata | 2026.6 | Apache-2.0 | IANA time zones for `zoneinfo` on Windows | |

## Backend development (`api/requirements-dev.txt`)

| Package | Version | Licence | Why |
|---|---|---|---|
| pytest | 9.2.0 | MIT | Tests |
| httpx2 | 2.18.1 | BSD-3-Clause | Starlette test client transport (replaces deprecated `httpx`, see D-021) |
| hypothesis | 6.177.1 | MPL-2.0 | Property-based tests (dev only) |
| ruff | 0.17.8 | MIT | Lint and format |
| mypy | 2.5.0 | MIT | Static types (strict) |
| bandit | 1.9.4 | Apache-2.0 | Python security lint |
| pip-audit | 2.10.1 | Apache-2.0 | Dependency vulnerability audit |

## Infrastructure

| Component | Version | Licence | Notes |
|---|---|---|---|
| PostgreSQL | 17 (`postgres:17` image, 17.12 at test time) | PostgreSQL Licence | Local Docker only; dev on port 55432, tests on 55433 (tmpfs) |

## Frontend runtime (`web/package.json` dependencies)

Exact pins. Licences read from each installed package's `package.json` on 2026-12-21. Node 22 or later (`engines`).

| Package | Version | Licence | Why it is here | Notes |
|---|---|---|---|---|
| react, react-dom | 19.3.1 | MIT | UI | Fixed stack |
| react-router | 8.5.5 | MIT | Routes, lazy screens | Fixed stack |
| @tanstack/react-query | 5.108.9 | MIT | Server state, caching, retries | Fixed stack |
| zustand | 5.1.0 | MIT | Interface state (theme, language, motion); persists only theme and language | Fixed stack |
| zod | 4.6.7 | MIT | Form and response validation | Fixed stack |
| i18next, react-i18next | 27.2.16, 18.0.4 | MIT | Arabic and English text, plurals | Fixed stack |
| radix-ui | 1.9.1 | MIT | Accessible primitives (radio group, switch, dropdown menu) | Used in the shadcn manner without the CLI (D-022) |
| sonner | 2.0.8 | MIT | Toasts | Its one injected stylesheet is allowed by hash in the CSP (D-024) |
| lucide-react | 1.94.0 | ISC | Icons | Only the icons used are bundled |
| openapi-fetch | 0.17.0 | MIT | Typed API client generated from the backend's OpenAPI contract | |
| workbox-window | 7.4.1 | MIT | Service-worker registration behind `virtual:pwa-register`, used by the update prompt | |
| @fontsource/ibm-plex-sans-arabic | 5.3.1 | OFL-1.1 | Self-hosted IBM Plex Sans Arabic, 400 to 700, Arabic and Latin subsets | Font licence; no runtime code |

## Frontend development (`web/package.json` devDependencies)

| Package | Version | Licence | Why |
|---|---|---|---|
| vite | 8.4.5 | MIT | Dev server and production build |
| @vitejs/plugin-react | 6.3.1 | MIT | React support in Vite |
| tailwindcss, @tailwindcss/vite | 4.3.5 | MIT | Styling from the Aurora Glass tokens |
| vite-plugin-pwa | 2.0.0 | MIT | Manifest and service worker (app shell only, D-025) |
| workbox-build | 7.4.1 | MIT | Service-worker generation, listed directly so the `glob` override below applies |
| typescript | 5.9.3 | Apache-2.0 | Types (strict) |
| @types/node, @types/react, @types/react-dom | 26.6.12, 19.3.4, 19.3.0 | MIT | Type definitions |
| eslint, @eslint/js, typescript-eslint, eslint-plugin-react-hooks, globals | 10.17.0, 10.0.1, 8.76.0, 7.1.1, 17.15.0 | MIT | Lint, including the rule that keeps tokens out of web storage |
| prettier | 3.10.3 | MIT | Format |
| vitest | 5.1.2 | MIT | Unit and component tests |
| jsdom | 31.3.0 | MIT | Browser-like environment for Vitest |
| @testing-library/react, @testing-library/user-event, @testing-library/jest-dom | 16.3.3, 14.6.15, 8.0.0 | MIT | Component tests through roles and labels |
| fast-check | 5.0.1 | MIT | Property-based tests |
| @playwright/test | 1.63.0 | Apache-2.0 | Browser suite (Chromium) |
| @axe-core/playwright | 4.14.1 | MPL-2.0 | Accessibility checks in the browser suite; used unmodified, dev only |
| openapi-typescript | 7.13.0 | MIT | Generates `src/api/schema.d.ts` from the backend contract |

### Overrides

| Override | Why |
|---|---|
| `playwright-core` pinned to 1.63.0 | Keeps the browser engine in step with `@playwright/test` 1.63.0 and the Chromium already on the machine. |
| `glob` 15.0.9 under `workbox-build` | The version `workbox-build` asks for carried moderate `npm audit` advisories. 15.0.9 clears them, and the service worker built with it passes `pwa.spec.ts`. |

### Licence census (all installed packages, 2026-12-21)

617 distinct packages: MIT 539, Apache-2.0 26, ISC 17, BSD-2-Clause 10, BSD-3-Clause 7, BlueOak-1.0.0 6, MPL-2.0 5, 0BSD 2, MIT OR CC0-1.0 2, OFL-1.1 1, Python-2.0 1, CC-BY-4.0 1. No AGPL, GPL or unknown licence.

The production tree (`npm ls --omit=dev --all`) has 95 packages: MIT 91, ISC 1, Apache-2.0 1, 0BSD 1 and the OFL-1.1 font. The less common licences above are all in build and test tools only: BlueOak-1.0.0 (glob and its helpers), MPL-2.0 (axe-core and lightningcss, used unmodified), Python-2.0 (argparse, inside `openapi-typescript`'s YAML parser) and CC-BY-4.0 (caniuse-lite browser data).

`npm audit`: 0 vulnerabilities at the time of the T03 checkpoint.

## Design and content references

- Original curriculum content is not available, so all academic content is synthetic and labelled «محتوى تجريبي — ليس من المنهج» (D-005).
- No paid templates, fonts or assets. The font is IBM Plex Sans Arabic (SIL OFL 1.1), served from the app bundle through Fontsource.
