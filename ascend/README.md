# ASCEND STUDY · Phase 1

منصة مذاكرة عربية (RTL أولًا) بالفهم والاسترجاع النشط والمراجعة المتباعدة. المجلد ده فيه **المرحلة الأولى**:
الهوية والصلاحيات وعزل المستأجرين، والشريحة الإلزامية الأولى: **تثبيت PWA ودخول على الموبايل ببيانات تجريبية**،
قبل أي وحدة دراسية. الهوية اللونية **Aurora Glass**.

ASCEND lives here as its own app. It shares nothing with the ARGON lab app at the repository root, and the root
`npm run lint`, `npm test` and `npm run build` ignore this folder.

## What is in Phase 1

| Part | What it does |
| --- | --- |
| `api/` | FastAPI + SQLAlchemy + Alembic on PostgreSQL. Argon2id passwords, server-side sessions in an HttpOnly cookie, double-submit CSRF with an Origin check, login rate limiting, roles (`owner`, `student` active; `teacher`, `institution_admin` reserved), and tenant isolation enforced by Postgres row-level security under a non-superuser app role. |
| `web/` | React 19 + TypeScript + Vite + Tailwind v4. Arabic-first RTL with an English LTR switch, Aurora Glass tokens in dark and light, sign-in, today's tasks, the seven subjects, an owner-only members page, and an install card. Installable PWA: manifest, icons, service worker that never caches API responses. |

Not in Phase 1, on purpose: WebGL or 3D at runtime, Next.js, study units, AI features. The 3D libraries, GSAP,
tldraw and Motion Canvas are installed so every repository in the plan is present, but ESLint blocks importing
them until their phase. `docs/REFERENCES.md` lists every repository and how it is included.

## Run it locally

Needs Python 3.13, Node 22 and PostgreSQL (17 in CI; 16 works locally).

```bash
# 1. Database: roles, schema, demo data (local development only)
cd ascend/api
python3 -m pip install -r requirements-dev.txt
ASCEND_ADMIN_URL=postgresql://postgres:postgres@127.0.0.1:5432/postgres \
ASCEND_DEMO_PASSWORD=choose-a-demo-password ./scripts/setup_local_db.sh

# 2. API on :8000 (plain http on localhost, so secure cookies are off here only)
ASCEND_COOKIE_SECURE=false python3 -m uvicorn ascend_api.main:create_app --factory --port 8000

# 3. Web on :5173, proxying /api to the API
cd ../web && npm ci && npm run dev
```

Demo accounts, all with the password you chose: `student@ascend.demo`, `owner@ascend.demo`, and
`student@other.demo` in a second tenant, used to prove isolation.

To try installing on a phone, serve the build over HTTPS (a PWA needs it outside localhost) and set
`ASCEND_ALLOWED_ORIGINS` to that origin.

## Checks

```bash
cd ascend/api && python3 -m pytest -q        # 19 tests, against a throwaway Postgres database
cd ascend/web && npm run lint && npm test     # type-check and 13 unit tests
cd ascend/web && npm run build
cd ascend/web && ASCEND_DEMO_PASSWORD=... npm run e2e   # Playwright, phone and desktop
```

CI runs all of them in `.github/workflows/ascend.yml`, with a Postgres 17 service.

## Security notes

- The browser never sees the session token: it is HttpOnly, and only its SHA-256 is stored.
- Nothing auth-related goes in `localStorage`. Only the theme and language preference do.
- The API connects as `ascend_app`, which is not a superuser and has no `BYPASSRLS`. Sign-in runs through two
  narrow `SECURITY DEFINER` functions, because the tenant isn't known until the user is found.
- Login rate limiting is in-process. Running more than one API process needs a shared store first.
- `scripts/bootstrap_roles.sql` has development passwords. Production roles need their own secrets.
