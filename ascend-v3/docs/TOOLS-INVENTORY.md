# جرد الأدوات والمهارات والوكلاء (TOOLS-INVENTORY)

جرد فعلي من الجلسة دي: أسماء موجودة على القرص، وأدوات اتجربت فعلًا، مش أرقام تاريخية (البرومبت، القسمين 19 و20).
وجود MCP مش دليل إنه شغال، وقراءة README مش استخدام.

آخر تحديث: 2026-12-19، Phase 0.

## 1. البيئة

| البند           | القيمة                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------- |
| مكان التشغيل    | حاوية Linux سحابية، مش اللابتوب                                                              |
| CPU / RAM       | 4 / 15.7 GiB (المتاح وقت القياس 15,126,302,720 B)                                            |
| المساحة الفاضية | 57,483,120,640 B                                                                             |
| الأدوات الأساسية | Docker 29.9.3، Node 22.23.5، npm 10.9.9، Python 3.13.18، Go 1.24.7، uv 0.11.32            |
| اللابتوب        | **BLOCKED:** جهاز Zain ظاهر في قائمة Remote Control، بس الفولدر مش متاح للجلسات السحابية. بوابات موارد اللابتوب (7.28 GiB ومساحة C:) ما اتقاستش. |

## 2. أدوات البوابات

| الأداة      | النسخة                     | المكان                                        | الحالة                                          |
| ----------- | -------------------------- | --------------------------------------------- | ----------------------------------------------- |
| semgrep     | 1.190.0                    | `/root/.local/bin/semgrep` (uv tool)          | PASS: بوابتين 21 و22 في `verify.py`             |
| gitleaks    | v8.30.1                    | صورة Docker `zricethezav/gitleaks` بالـ digest | PASS: بوابة 23                                  |
| osv-scanner | 2.8.0 (osv-scalibr 0.5.4)  | `/root/.local/bin/osv-scanner`                | PASS: بوابة 24                                  |
| actionlint  | v1.7.12                    | `/root/.local/bin/actionlint`                 | PASS: فحص الـ workflow مرة واحدة (exit 0)        |
| Postgres    | 17.12                      | container `ascend-v3-postgres-1` على `127.0.0.1:55432` | PASS: اختبارات قاعدة البيانات             |
| Playwright  | 1.63.0 + Chromium 158      | متثبت في الحاوية، مش تبعية للمشروع            | اتستخدم لقياسات الأداء (`PERFORMANCE.md`)       |
| bandit، pip-audit، ruff، mypy، pytest | من `api/requirements-dev.txt` | `ascend-v3/.venv`                | PASS: بوابات `verify.py`                        |

التفاصيل (الترخيص والحجم) في `REFERENCES.md`.

## 3. خوادم MCP (القسم 20.2)

| الخادم                        | الحالة          | الدليل من الجلسة دي                                                                                                     |
| ----------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Context7 (connector)          | PASS            | `resolve-library-id` ×7 و`query-docs` ×5: Vitest وESLint وreact-i18next وTypeScript و@vitejs/plugin-react وvite-plugin-pwa. اتستخدم في Task 4. |
| Figma (connector)             | PASS            | `whoami` رد. الحساب المتصل لسه محتاج Zain يأكد إنه حسابه (`DECISIONS.md`).                                             |
| shadcn                        | PASS            | `get_project_registries` رد. مفيش `components.json` لسه.                                                               |
| SkillSpector                  | FAIL            | `scan_skill` وقف بعد 60 ثانية من غير نتيجة، مرتين، حتى على `SKILL.md` حجمه 2.5 KB.                                     |
| Motion Docs (خادم `motion` المحلي) | FAIL       | البروكسي رفض الاتصال (ERR_PROXY_TUNNEL، 403)، ونفس الرفض ظهر تاني لما الجلسة اتوصلت من جديد.                            |
| Figma المحلي (`figma` في إعدادات الريبو) | FAIL | نفس رفض البروكسي. الـ connector بتاع Figma شغال بداله.                                                                 |
| Context7 كـ plugin            | FAIL            | نفس رفض البروكسي. الـ connector شغال بداله.                                                                            |
| Playwright MCP                | NOT VERIFIED    | الأدوات ظاهرة وما اتنادتش. (مكتبة Playwright نفسها اتستخدمت للقياس، ودي مش الـ MCP.)                                  |
| Chrome DevTools MCP           | NOT VERIFIED    | الأدوات ظاهرة وما اتنادتش.                                                                                             |
| GitHub MCP                    | NOT VERIFIED    | الأدوات ظاهرة وما اتنادتش. فيه أدوات كتابة، فهيتستخدم للقراءة بس. الـ push بيتعمل بـ git على الفرع المسموح.            |
| tldraw                        | NOT VERIFIED    | الأدوات ظاهرة وما اتنادتش.                                                                                             |
| DeepWiki                      | NOT IMPLEMENTED | مش متضاف.                                                                                                              |
| Microsoft Learn               | NOT IMPLEMENTED | مش متضاف.                                                                                                              |
| Blender                       | DEFERRED        | مؤجل في البرومبت (موارد الجهاز)، ومش متضاف.                                                                            |
| Firecrawl                     | NOT VERIFIED    | مهارات firecrawl موجودة على القرص، ومفيش أدوات MCP ليه في الجلسة. للمراجع بس.                                          |

فيه connectors تانية متصلة بحساب Zain وبرا نطاق البرومبت. ما اتستخدمش أي واحد منها.

## 4. المهارات

العدد على القرص: **403** ملف `SKILL.md`، بـ **341** اسم مختلف، بالأمر:

```bash
find / -xdev -name SKILL.md -not -path "*/node_modules/*"
```

مقارنة بقائمة القسم 20.1:

| من القائمة                                                                                     | على القرص                                                                                                                             |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| superpowers (brainstorming، writing-plans، executing-plans، test-driven-development، systematic-debugging، verification-before-completion) | موجودين كلهم                                                                                                                          |
| karpathy-guidelines، frontend-design، hallmark، web-design-guidelines                          | موجودين                                                                                                                               |
| composition-patterns، react-best-practices، react-view-transitions                             | موجودين بأسماء `vercel-composition-patterns` و`react-best-practices`/`vercel-react-best-practices` و`vercel-react-view-transitions` |
| Emil Kowalski (emil-design-eng، animate، review-animations)                                    | موجودين: `emil-design-eng` و`emil-animate` و`review-animations`                                                                       |
| educational-motion-review، ascend-arabic-rtl، arabic-ux-microcopy                              | موجودين                                                                                                                               |
| figma-use، figma-generate-design، figma-generate-library، figma-design-to-code، figma-implement-motion، figma-code-connect، figma-3d-transforms، figma-shaders | موجودين (الاتنين الأخيرين من Phase 8 بس)                                                                                              |
| impeccable، taste-skill                                                                        | **مش موجودين**                                                                                                                        |
| shadcn skill                                                                                   | **مش موجود** (الـ MCP بتاعه شغال)                                                                                                     |
| ascend-master-orchestrator، ascend-project-guard، ascend-architecture، ascend-zero-cost-guard، ascend-quality-gates، ascend-security-baseline، ascend-pwa | **مش موجودين.** الموجود من مهارات ascend: `ascend-arabic-rtl` و`ascend-design-system-patterns` و`ascend-responsive-design`             |
| Three.js skills                                                                                | **مش موجودة** (Phase 8)                                                                                                               |
| UI/UX Pro Max                                                                                  | موجودة بس **مستبعدة**: فحص SkillSpector ما اكتملش                                                                                     |

المهارات اللي اتستخدمت فعلًا في Phase 0 (بأداة Skill): `superpowers:brainstorming` و`superpowers:writing-plans` و
`superpowers:executing-plans` و`superpowers:test-driven-development`.

## 5. الـ Plugins (القسم 20.3)

| من القائمة                    | على القرص                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Figma، Context7، GitHub، Firecrawl | موجودين (`figma`، `context7`، `github`، `firecrawl`)                                                              |
| Frontend UI Engineering، A11y Enforcer، Playwright، Figma to Code | موجودين (`frontend-ui-engineering`، `a11y-enforcer`، `playwright`، `figma-to-code`)             |
| حزم Zain الشخصية              | الموجود: `zain-duet-study-engineering`، `antigravity-portable-duet`، `zain-design-engineering`، `ascend-design-foundations`. **مش لاقي بالاسم:** Zain GitHub Skills وZain OS Quest Skills |

## 6. الوكلاء (القسم 21)

ولا وكيل من التمانية متعرف على القرص كملف `<name>.md`:

| الوكيل                   | على القرص                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| software-architect       | مش موجود. الأقرب: `feature-dev:code-architect`                                                                           |
| full-stack-engineer      | مش موجود. الأقرب: `general-purpose`                                                                                      |
| ui-ux-director           | مش موجود                                                                                                                 |
| motion-design-agent      | مش موجود                                                                                                                 |
| visual-explanation-agent | مش موجود                                                                                                                 |
| zain-study-tutor         | مش موجود (فيه مهارات `zsu-*` من `zain-duet-study-engineering`)                                                           |
| testing-agent            | مش موجود. الأقرب: `code-modernization:test-engineer`                                                                     |
| security-auditor         | فيه وكيل بنفس الاسم من plugin تاني: `code-modernization:security-auditor`. ده مش التعريف الخاص بـ Zain                  |

أداة Agent متاحة. لحد آخر التوثيق في Phase 0 **ما اتستدعاش أي وكيل**، والأدوار اتعملت في الجلسة نفسها. مراجعة الفرع
كله في آخر Phase 0 بتتعمل بوكيل مراجعة، والـ ID الحقيقي بتاعه بيتسجل هنا وفي التقرير.
