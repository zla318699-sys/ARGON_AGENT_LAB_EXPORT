# الأداء (PERFORMANCE)

كل رقم هنا اتقاس فعلًا يوم 2026-12-19، ومكتوب جنبه اتقاس إزاي. ممنوع اختراع أرقام (البرومبت، القسم 16). اللي ما
اتقاسش حالته NOT VERIFIED.

## بيئة القياس

القياسات دي من **حاوية Linux سحابية**: 4 CPU، و15.7 GiB RAM، وDocker 29.9.3، وNode 22.23.5، وPython 3.13.18. دي
**مش** اللابتوب المستهدف (Windows، حوالي 7.28 GiB RAM). الأرقام على اللابتوب هتختلف، وقياسها **BLOCKED** لحد ما
يبقى فيه جلسة شغالة عليه.

وقت القياس كانت البوابة شايفة: RAM متاحة 15,126,302,720 B (`free -b`)، ومساحة فاضية 57,483,120,640 B
(`df -B1`). الحدود 1.5 GiB و5 GiB.

السكريبتات اللي اتقاس بيها محفوظة برا الريبو (`DECISIONS.md`، Task 7). الطريقة مكتوبة تحت كل رقم علشان القياس يتعاد.

## ملخص مقابل البرومبت

| المقياس                | الرقم المقاس                                                         | الهدف                | الحالة                |
| ---------------------- | -------------------------------------------------------------------- | -------------------- | --------------------- |
| Bundle Size (JS أولي)  | 86,027 B gzip                                                        | أقل من 200 KB gzip   | PASS (بوابة 19)       |
| Build Time             | Vite: 126 ms (وسيط 3 مرات)                                           | —                    | اتقاس                 |
| Startup Time (API)     | 0.284 s لحد أول رد 200 (وسيط 5 مرات)                                 | —                    | اتقاس                 |
| Startup (الواجهة): LCP | 56.0 ms على 360x800، و48.0 ms على 1280x800                           | أقل من 2.5 s         | PASS في المعمل (lab)  |
| CLS                    | 0.0000                                                               | أقل من 0.1           | PASS في المعمل        |
| INP                    | ما اتقاسش كـ INP (محتاج تفاعل حقيقي). أبطأ Event Timing للزرار: 24 ms | أقل من 200 ms        | NOT VERIFIED (field)  |
| API Latency            | p50 0.492 ms، وp95 0.670 ms، وp99 0.925 ms (`/api/v1/health`)        | —                    | اتقاس                 |
| RAM                    | API 45.7 MiB، وPostgres ساكن 41.39 MiB، وأكبر عملية في البوابات 200 MiB | —                    | اتقاس                 |
| CPU                    | البوابات كلها: 22.0 s user + 3.2 s sys في 21.7 s                     | —                    | اتقاس                 |
| Frame Rate             | —                                                                    | —                    | NOT VERIFIED: مفيش حركة لسه (Phase 2، وعلى اللابتوب في Phase 8) |
| أداء الـ Queries       | —                                                                    | —                    | NOT VERIFIED: مفيش Queries للتطبيق لسه (أول جداول في Phase 1) |

## التفاصيل

### حجم الحزمة

```text
npm run build   (vite v8.4.4، 42 module)
dist/index.html                  0.33 kB │ gzip:  0.24 kB
dist/assets/index-A2JBZG18.js  277.09 kB │ gzip: 87.15 kB

.venv/bin/python scripts/verify.py --bundle-check web/dist
initial JS: 86,027 bytes gzip (budget 200,000)
```

- البوابة بتحسب ملف الدخول وملفات الـ `modulepreload` من `index.html`، مضغوطين بـ gzip مستوى 9 من Python
  (`gzip.compress`، `mtime=0`): **86,027 B**، يعني 43% من الميزانية.
- نفس الملف بـ `gzip -9` بتاع GNU: 86,008 B. رقم Vite (87.15 kB) بمستوى ضغط مختلف.
- الحجم الخام: 277,096 B. الحزمة فيها React وReact DOM وi18next، ومفيش تقسيم للكود لسه (مفيش Routes).

### وقت الـ Build

```text
npm run -s build   ×3
run 1: wall 411 ms; vite: built in 134ms
run 2: wall 348 ms; vite: built in 118ms
run 3: wall 365 ms; vite: built in 126ms
```

الوسيط: 126 ms حسب Vite، و365 ms للأمر كله (شامل تشغيل Node).

### تشغيل الـ API

الطريقة: تشغيل `uvicorn ascend_api.main:create_app --factory` على port فاضي، وطلب `GET /api/v1/health` كل 5 ms
لحد أول رد 200. الوقت من تشغيل العملية لأول 200.

```text
cold start to first 200, 5 runs (s): 0.413, 0.284, 0.277, 0.284, 0.306; median 0.284
```

### زمن استجابة الـ API

الطريقة: 1,000 طلب `GET /api/v1/health` ورا بعض على اتصال keep-alive واحد (`http.client` من Python)، بعد 50 طلب
تسخين مش محسوبين. كل رد اتأكد إنه 200 و`{"status":"ok"}`.

```text
health latency (ms): p50 0.492, p95 0.670, p99 0.925, max 1.437, mean 0.513
throughput (sequential, 1 connection): 1946 req/s over 0.514 s
uvicorn CPU during the run: 0.49 s of 0.514 s wall
uvicorn RSS: 45.7 MiB after start, 45.7 MiB after the run
```

ده Endpoint فاضي على localhost، فالرقم ده خط أساس للإطار نفسه، مش لأي ميزة.

### الواجهة في متصفح

الطريقة: `vite preview` على `127.0.0.1:4173`، وChromium 158 headless من Playwright 1.63.0 المتثبت في الحاوية. 5
مرات لكل مقاس، وكل مرة context جديد (من غير cache). من غير أي تبطيء للشبكة أو الـ CPU، فالأرقام دي **معمل على نفس
الجهاز**، مش موبايل حقيقي ولا شبكة حقيقية.

| المقياس (الوسيط)               | 360x800  | 1280x800 |
| ------------------------------ | -------- | -------- |
| TTFB                           | 2.9 ms   | 3.0 ms   |
| FCP                            | 56.0 ms  | 48.0 ms  |
| LCP                            | 56.0 ms  | 48.0 ms  |
| DOMContentLoaded               | 31.6 ms  | 31.4 ms  |
| CLS (وأعلى قيمة في الـ 5 مرات) | 0.0000 (0.0000) | 0.0000 (0.0000) |
| JS Heap المستخدم               | 1.85 MiB | 1.85 MiB |
| عدد عناصر الـ DOM              | 43       | 43       |

LCP في كل مرة: 360x800 = 100.0، 48.0، 56.0، 48.0، 60.0 ms. و1280x800 = 48.0، 48.0، 60.0، 48.0، 60.0 ms.

**زرار تغيير اللغة:** Playwright بيدوس عليه، وEvent Timing بيسجل الأحداث اللي مدتها 16 ms أو أكتر. كل مرة اتسجل 3
أحداث، وأبطأ واحد كان 16 ms على 360x800 و24 ms على 1280x800 (Event Timing بيقرّب لأقرب 8 ms). الوقت من الضغطة لحد ما
`lang` بقت `en`، مقاس من Playwright وشامل وقت التواصل مع المتصفح: 72 ms و69 ms. ده مش INP: الـ INP محتاج تفاعلات
مستخدم حقيقي على مدار الزيارة.

### الاختبارات والبوابات

| الأمر                                  | النتيجة                     | المدة (من الأداة نفسها) |
| -------------------------------------- | --------------------------- | ----------------------- |
| `pytest -q -W error` في `scripts/`     | 35 passed                   | 0.59 s                  |
| `pytest -q -W error` في `api/`         | 18 passed                   | 0.73 s                  |
| `npm test` (Vitest) في `web/`          | 26 passed، 3 ملفات          | 1.00 s                  |
| `scripts/verify.py` (البوابات كلها)    | 24 passed، 0 failed، 0 blocked | 21.7 s                  |

الـ CPU والذاكرة لتشغيل البوابات كلها: مقاسين بـ `resource.getrusage(RUSAGE_CHILDREN)` بعد ما `verify.py` خلص.

```text
24 passed, 0 failed, 0 blocked, of 24 gates
exit 0; wall 21.7 s; child CPU user 22.0 s + sys 3.2 s; largest child max RSS 200 MiB
```

ذاكرة container الـ gitleaks مش محسوبة هنا، لأن Docker هو اللي بيشغله مش `verify.py`.

### Postgres

```text
docker stats --no-stream ascend-v3-postgres-1
ascend-v3-postgres-1 mem 41.39MiB / 15.71GiB cpu 0.00%
```

ده Postgres 17.12 ساكن، من غير أي جداول للتطبيق.

### المساحة على القرص

| الحاجة                         | الحجم         |
| ------------------------------ | ------------- |
| `web/node_modules`             | 158,877,210 B |
| `.venv` (Python)               | 175,999,218 B |
| `.osv-db` (قاعدة الثغرات offline) | 263,556,283 B |
| صورة `postgres:17`             | 665,592,389 B |
| صورة gitleaks                  | 76,584,831 B  |
| بيئة semgrep                   | 352,306,958 B |
| osv-scanner                    | 89,282,746 B  |
