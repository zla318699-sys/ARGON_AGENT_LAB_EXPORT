# ASCEND STUDY · V3

منصة مذاكرة ذكية متعددة المستخدمين، عربية RTL أولًا، تعمل على الويب وكتطبيق PWA يتثبت على الموبايل والكمبيوتر.
الفهم بشرح قصير، والاسترجاع النشط قبل كشف الإجابة، والمراجعة المتباعدة، والمحاكاة التفاعلية لكل مادة، وتشخيص نقاط الضعف.

This folder is the V3 rebuild from zero (spec: `docs/SPEC.md`). It shares no code, database, ports or volumes
with the Phase 1 folder `../ascend` or the ARGON app at the repository root.

| Path | What it is |
| --- | --- |
| `api/` | FastAPI modular monolith on PostgreSQL 17 with row-level security |
| `web/` | React 19 + TypeScript + Vite + Tailwind v4 PWA, Arabic RTL first |
| `docs/` | Decisions, build state, security, performance, references, traceability, runbooks |
| `scripts/` | Resource gate, build-state CLI, governance verifier, local CI |

Status of every requirement: `docs/REQUIREMENTS-TRACEABILITY.md`. How to run it on Windows:
`docs/RUNBOOK-WINDOWS.md`. Current build state: `docs/BUILD-STATE.json`.
