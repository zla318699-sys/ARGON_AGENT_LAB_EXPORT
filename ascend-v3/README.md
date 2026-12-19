# ASCEND STUDY V3

منصة مذاكرة عربية أولًا (RTL) بتتبني من الصفر حسب `ASCEND_BUILD_PROMPT` v3.1، مرحلة مرحلة، وكل مرحلة بتقفل
ببوابات جودة وأمان وتقرير وموافقة Zain.

مساحة العمل دي معزولة: ما بتشاركش أي كود ولا قاعدة بيانات ولا Ports مع `ascend/` (المحاولة القديمة، للقراءة فقط)
ولا مع تطبيق ARGON في جذر الريبو.

| المجلد | المحتوى |
| --- | --- |
| `api/` | FastAPI + SQLAlchemy 2 + Alembic على PostgreSQL 17 |
| `web/` | React 19 + TypeScript + Vite، عربي RTL افتراضيًا |
| `scripts/` | بوابة الموارد ومشغّل كل البوابات (Python من غير تبعيات) |
| `docs/` | القرارات، خريطة المراحل، المراجع، الأمان، الأداء، الـAPI، جرد الأدوات |

## التشغيل

```bash
cp .env.example .env                     # واكتب قيم محلية
docker compose up -d --wait              # Postgres 17 على 127.0.0.1:55432
python3.13 -m venv .venv && .venv/bin/pip install -r api/requirements-dev.txt
(cd web && npm ci)
.venv/bin/python scripts/verify.py       # كل البوابات بالترتيب
```

الحالة الحالية: Phase 0 (الأساس). التفاصيل في `docs/PHASE-MAP.md`.
