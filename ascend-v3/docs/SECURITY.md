# الأمان (SECURITY)

الملف ده بيفرق بين اللي موجود ومختبر دلوقتي واللي لسه مخطط. البرومبت (القسم 22) بيمنع ادعاء أمان من غير دليل، فكل
بند عليه حالة.

آخر تحديث: 2026-12-19، Phase 0. المشروع لسه مفيهوش مستخدمين ولا دخول ولا بيانات، وفيه Endpoint واحد بس.

## ضوابط القسم 14 وحالتها

| الضابط                                                                                        | الحالة                         | المرحلة / الدليل                                                                                                                 |
| --------------------------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| كلمات السر بـ Argon2id                                                                        | NOT IMPLEMENTED                | Phase 1                                                                                                                          |
| جلسات بتوكن عشوائي في Cookie (HttpOnly، Secure، SameSite، Path=/)، والسيرفر بيخزن SHA-256 بس | NOT IMPLEMENTED                | Phase 1                                                                                                                          |
| CSRF: Double-Submit Token وتحقق من Origin                                                     | NOT IMPLEMENTED                | Phase 1                                                                                                                          |
| Rate Limiting على الدخول والـ Endpoints الحساسة                                               | NOT IMPLEMENTED                | Phase 1                                                                                                                          |
| RBAC على كل Endpoint، واختبار مسموح وممنوع لكل دور                                            | NOT IMPLEMENTED                | Phase 1. الـ Endpoint الوحيد (`/api/v1/health`) عام بالتصميم.                                                                    |
| RLS على كل جدول مستأجر، ودور `ascend_app` من غير SUPERUSER ولا BYPASSRLS، ودور منفصل للـ Migrations | NOT IMPLEMENTED                | Phase 1. مفيش جداول لسه.                                                                                                         |
| مفيش Auth Token في LocalStorage أو SessionStorage                                             | PASS (فحص ثابت)               | قاعدة Semgrep `no-web-storage-tokens` في بوابة الفحص. اختبار E2E في Phase 1.                                                    |
| Input Validation على كل مدخل                                                                  | NOT IMPLEMENTED                | مع أول Endpoint بياخد مدخلات (Phase 1).                                                                                         |
| إخفاء الأسرار من اللوجات                                                                      | PASS لمشغّل البوابات بس       | `verify.py` بيخفي قيم `.env` وأي باسورد جوه URL (اختبارات في `scripts/tests/test_verify.py`). لوجات التطبيق: Phase 1.            |
| Audit Events                                                                                  | NOT IMPLEMENTED                | Phase 1                                                                                                                          |
| Security Headers وCSP صارمة                                                                   | NOT IMPLEMENTED                | مع أول صفحة بتتخدم من السيرفر. صفحات Swagger UI وReDoc مقفولة من دلوقتي لأنها بتحمّل من CDN.                                    |
| رفع الملفات (النوع والحجم والتخزين والأسماء العشوائية)                                       | NOT IMPLEMENTED                | Phase 3                                                                                                                          |
| الأسرار في متغيرات البيئة بس، و`.env.example` فاضي، وgitleaks في الـ CI                       | PASS                           | `.env` متجاهل في git وصلاحياته 600. `.env.example` مفاتيح من غير قيم. gitleaks بوابة في `verify.py` والـ CI.                    |
| بيانات اصطناعية بس                                                                            | PASS                           | مفيش بيانات خالص. اختبارات قاعدة البيانات بتعمل قاعدة مؤقتة وبتمسحها حتى لو الاختبار فشل (اختبارين).                            |

## الموجود دلوقتي

### 1. الماسحات (جوه `scripts/verify.py` والـ CI)

| البوابة             | بيفحص إيه                                                                                         | اتجرب إنه بيفشل فعلًا؟                                  |
| ------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| gitleaks v8.30.1    | الأسرار في تاريخ الـ commits اللي بتلمس `ascend-v3`، بالقواعد الافتراضية ومن غير أي استثناء عام | أيوه: باسورد تجريبي في ريبو مؤقت → leak واحد، exit 1  |
| semgrep 1.190.0     | 5 قواعد محلية (تحت)، ومعاها اختبارات للقواعد نفسها                                                | أيوه: ملف فيه `verify=False` → exit 1                   |
| bandit 1.9.4        | كود Python في `api` و`scripts`                                                                    | —                                                       |
| pip-audit 2.10.1    | ثغرات تبعيات Python                                                                               | أيوه: `urllib3==1.24.1` → exit 1                        |
| npm audit           | ثغرات تبعيات الواجهة (`--audit-level=high`)                                                       | أيوه: `lodash 4.17.15` → exit 1                         |
| osv-scanner 2.8.0   | ملفات القفل التلاتة، بقاعدة بيانات offline، وبيفشل على أي severity                                | أيوه: `urllib3==1.24.1` → exit 1                        |

قواعد Semgrep المحلية في `.semgrep/`، وكل قاعدة معاها ملف أمثلة بيتختبر بـ `semgrep --test`:

| القاعدة                  | اللغة   | بتمنع                                                                                                   |
| ------------------------ | ------- | ------------------------------------------------------------------------------------------------------- |
| `no-web-storage-tokens`  | TS/JS   | أي `sessionStorage`، وأي كتابة في `localStorage` غير مفتاحي `ascend.theme` و`ascend.lang`                |
| `no-dangerous-html`      | TS/JS   | `dangerouslySetInnerHTML`، و`innerHTML`/`outerHTML`، و`insertAdjacentHTML`، و`document.write`          |
| `no-eval`                | TS/JS   | `eval`، و`new Function`، و`setTimeout`/`setInterval` بنص                                                |
| `no-sql-string-building` | Python  | SQL متبني بـ f-string أو `%` أو `.format` أو `+` في `execute` و`text()` و`sql.SQL()`                    |
| `no-tls-verify-off`      | Python  | `verify=False`، و`ssl._create_unverified_context`، و`CERT_NONE`، و`urllib3.disable_warnings`، و`PYTHONHTTPSVERIFY=0` |

### 2. سلسلة التوريد

- ملفات قفل Python بالـ hashes (`uv pip compile --generate-hashes`). الـ CI بيثبت بـ `--require-hashes`، وpip بيشغّل
  فحص الـ hashes لوحده محليًا لما الملف فيه hashes.
- الواجهة: `package-lock.json` و`npm ci`، و`web/.npmrc` فيه `ignore-scripts=true` (مفيش install scripts بتشتغل)،
  و`engine-strict=true`، و`save-exact=true`.
- صور Docker في الـ CI متثبتة بالـ digest (Postgres وgitleaks). Postgres المحلي على tag `postgres:17`.
- osv-scanner وactionlint اتبنوا بـ `go install`، والـ checksums اتراجعت على sum.golang.org.

### 3. الأسرار

- `.env` محلي بس: متجاهل في git، وصلاحياته 600، وعمره ما اتطبع ولا اتعمله commit.
- `verify.py` بيخفي قيمه من أي طباعة أو لوج، ومعاها أي باسورد جوه URL، وفيه اختبار بيثبت ده.
- باسورد Postgres في الـ CI متولد من رقم التشغيل، مش نص ثابت.
- القيم التجريبية في الاختبارات أسماؤها واضحة (`pw-SENTINEL-…`). الوحيدة اللي gitleaks مسكها عليها
  `# gitleaks:allow` وتعليق.

### 4. العزل

- Postgres مربوط على `127.0.0.1:55432` بس، باسم مشروع وvolume مستقلين.
- اختبارات قاعدة البيانات بتشتغل على قاعدة مؤقتة `ascend_test_<hex>` بتتمسح بـ `drop database … with (force)` حتى لو
  الاختبار فشل.
- `ascend/` القديم للقراءة بس، والبوابة 2 بتثبت إنه ما اتغيرش.

### 5. الـ CI

- `workflow_dispatch` بس، و`permissions: contents: read`، و`persist-credentials: false` في الـ checkout، و
  `concurrency` بيلغي التشغيل القديم.
- **NOT VERIFIED:** الـ workflow ما اشتغلش ولا مرة.

### 6. سطح الـ API والواجهة

- Endpoint واحد: `GET /api/v1/health`. صفحات التوثيق التفاعلية مقفولة، والـ OpenAPI JSON بس على
  `/api/v1/openapi.json`.
- `opentelemetry-api` داخل كتبعية لـ fastapi، من غير SDK ولا exporter، فمفيش بيانات بتطلع.
- الواجهة: i18next شغال بـ `escapeValue: false` لأن React بيعمل escape للنص بنفسه، وقاعدة `no-dangerous-html`
  بتمنع الطريق اللي ممكن يتخطى ده.

## المخاطر والحاجات الناقصة

| البند                                                                                         | الحالة                                    |
| --------------------------------------------------------------------------------------------- | ----------------------------------------- |
| الـ actions في الـ workflow متثبتة بالـ tag مش بالـ SHA                                         | DEFERRED لـ Phase 10                      |
| الـ CI ما اشتغلش                                                                              | NOT VERIFIED، مستني إذن Zain              |
| gitleaks بيفحص اللي اتعمله commit بس، مش الملفات اللي لسه ما اتعملهاش commit                    | مقبول (اللي بيطلع برا هو الـ commits)     |
| قواعد Semgrep 5 محلية بس، مش مكتبة Semgrep الرسمية                                            | مقبول لـ Phase 0، وبتزيد مع كل مرحلة     |
| مفيش Threat Model لسه                                                                         | Phase 1، قبل كود الدخول                   |
| فحص axe في متصفح حقيقي                                                                        | بيتعمل مرة في تحقق Phase 0، وأوتوماتيك من Phase 2 |
