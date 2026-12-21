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

## Frontend

Added with T03 (web foundation). Each package is listed with its licence when it is installed.

## Design and content references

- Original curriculum content is not available, so all academic content is synthetic and labelled «محتوى تجريبي — ليس من المنهج» (D-005).
- No paid templates, fonts or assets. The font is IBM Plex Sans Arabic (SIL OFL 1.1), served from the app bundle through Fontsource.
