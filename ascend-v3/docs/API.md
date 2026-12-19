# الـ API

عقد الـ API بين الواجهة والسيرفر. المصدر الأساسي هو الـ OpenAPI اللي FastAPI بيولده من الكود، والملف ده بيشرح
القواعد ويلخص الـ Endpoints (البرومبت، القسم 13.4).

آخر تحديث: 2026-12-19، Phase 0.

## القواعد

| القاعدة                                                                                   | الحالة                                                                     |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| كل الـ Endpoints تحت `/api/v1`                                                            | PASS: `API_PREFIX = "/api/v1"` في `api/ascend_api/main.py`، ومختبر         |
| توثيق تلقائي (OpenAPI)                                                                    | PASS: `GET /api/v1/openapi.json` (OpenAPI 3.1.0)، ومختبر                   |
| صفحات Swagger UI وReDoc                                                                   | مقفولة عن قصد: FastAPI بيحمّلهم من cdn.jsdelivr.net (شوف `DECISIONS.md`) |
| أخطاء بصيغة واحدة (`code`، و`message` مترجمة، و`details`) من غير تفاصيل داخلية           | NOT IMPLEMENTED: Phase 1، مع أول Endpoint ليه أخطاء خاصة بيه             |
| Pagination وFilters موحدة                                                                 | NOT IMPLEMENTED: مع أول قائمة (Phase 2)                                    |
| الواجهة بتكلم السيرفر عن طريق Client متولد من الـ OpenAPI، وأي تغيير في العقد = توليد جديد + اختبار عقد | NOT IMPLEMENTED: `web/src/api/` فاضي. الأداة تتختار وتتسجل في `REFERENCES.md` في الشريحة العمودية |

## الـ Endpoints

| الطريقة والمسار          | الدخول | الرد                                     | الاختبارات (`api/tests/test_health.py`)                                     |
| ------------------------ | ------ | ---------------------------------------- | --------------------------------------------------------------------------- |
| `GET /api/v1/health`     | عام    | `200` و`{"status": "ok"}`                | `test_health_returns_ok`                                                    |
| `GET /api/v1/openapi.json` | عام  | `200` وschema الـ OpenAPI               | `test_openapi_is_served_under_api_v1` (وبيتأكد إن `/openapi.json` برا `/api/v1` بيرجع 404) |
| مسار مش موجود            | —      | `404`                                    | `test_unknown_path_is_404` (بالمسار `/api/v1/no-such-endpoint`)             |

الـ schema الحالي فيه مسار واحد بس (`/api/v1/health`، tag `system`، operationId `health_api_v1_health_get`)،
والعنوان `ASCEND STUDY API` والنسخة `0.0.0`.

## التشغيل محليًا

```bash
cd ascend-v3/api
../.venv/bin/python -m uvicorn ascend_api.main:create_app --factory --host 127.0.0.1 --port 8000
```

وبعدين:

```bash
curl -s http://127.0.0.1:8000/api/v1/health
```

وللـ schema من غير تشغيل سيرفر:

```bash
cd ascend-v3/api
../.venv/bin/python -c "import json; from ascend_api.main import create_app; print(json.dumps(create_app().openapi(), indent=2))"
```

## حدود الوحدات

كل وحدة في `api/ascend_api/modules/` بتكشف `service` بس للوحدات التانية، و`core` ما بيستوردش من أي وحدة. اختبار
`test_codebase_has_no_violations` (في `api/tests/test_boundaries.py`) بيفشل لو أي import كسر القاعدة دي.

## الأداء

زمن رد `/api/v1/health` على localhost: p50 0.492 ms وp95 0.670 ms. التفاصيل والطريقة في `PERFORMANCE.md`.
