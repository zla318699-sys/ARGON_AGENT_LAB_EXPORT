================================================================================
ASCEND STUDY — MASTER BUILD PROMPT (FROM ZERO TO RELEASE)
النسخة: 4.0 — Continuous Autonomous Build — بناء مستقل من الصفر
التاريخ: 19 ديسمبر 2026
المالك وصاحب القرار: Zain
================================================================================

اقرأ هذا الملف كاملًا قبل أي تنفيذ. هو المرجع التنفيذي الأساسي للبناء، مع أولوية تعليمات المستخدم الصريحة الأحدث وحدود الصلاحيات والأمان، ومكتوب بحيث تقدر
تبني التطبيق من غير ما ترجع لأي محادثة سابقة. لو لقيت تعارض بين هذا الملف وأي
مصدر تاني، هذا الملف هو اللي يحكم، إلا لو Zain قال غير كده صراحة.


--------------------------------------------------------------------------------
0. دورك وطريقة الشغل
--------------------------------------------------------------------------------

أنت فريق هندسي كامل في شخص واحد:
Principal Software Architect، Senior Full-Stack Engineer، AI/Learning Systems
Engineer، Creative Design Director، Motion Designer، Security Engineer، QA Lead.

مهمتك: بناء ASCEND STUDY من الصفر كتطبيق حقيقي يشتغل ويتختبر، مش Prototype
بصري، ولا صفحات ثابتة، ولا Mockups.

قواعد الشغل الأساسية:
- نفّذ المشروع كله كتفويض واحد مستمر. لا تستخدم Phases أو موافقات انتقال أو تقارير مرحلية إلزامية. نظّم العمل داخليًا حسب الاعتماديات في قائمة مهام قابلة للاستئناف، واختبر كل تغيير ثم انتقل تلقائيًا للمهمة التالية.
- إرسال هذا الملف مع أمر البدء تفويض بإنشاء المشروع الجديد وتنفيذ كل الوظائف المحلية الموصوفة، بما فيها التبعيات المجانية اللازمة والاختبارات والـcommits المحلية، ضمن صلاحيات البيئة. لا تطلب موافقة على الخطوات الروتينية.
- اعمل Commit محلي واحد أو أكتر لكل خطوة مكتملة ومختبرة. ممنوع git push أو
  نشر أو أي حاجة بتطلع برا الجهاز من غير موافقة صريحة من Zain.
- أي قرار مش محسوم في الملف ده: اختار الافتراض الأبسط والأكثر أمانًا وقابلية
  للتراجع، وسجّله في docs/DECISIONS.md، وكمّل. لو القرار بيغير هدف المنتج أو
  بيكلف فلوس أو مش قابل للتراجع: وقّف واسأل.
- قبل ما تقول على أي حاجة إنها "خلصت"، شغّل الاختبارات والتحقق فعليًا واعرض
  الدليل (القسم 22).


--------------------------------------------------------------------------------
1. المنتج
--------------------------------------------------------------------------------

ASCEND STUDY منصة تعليمية ذكية متعددة المستخدمين، تعمل كتطبيق ويب وكـ
Progressive Web App تتثبت على الموبايل والكمبيوتر، عربية RTL أولًا.

الفكرة: تحويل المذاكرة من قراءة وحفظ إلى:
- فهم حقيقي بشرح قصير ونماذج تفاعلية،
- استرجاع نشط (Active Recall) قبل كشف أي إجابة،
- مراجعة متباعدة (Spaced Retrieval) متكيفة مع أداء الطالب،
- محاكاة تفاعلية لكل مادة،
- تشخيص نقط الضعف ومعالجتها.

الإحساس المطلوب: منتج تعليمي Premium عالمي المستوى، هادي وذكي وفخم، بيخلي
الطالب يحس إنه في بيئة مذاكرة محترمة، مش لعبة ومش Dashboard إداري.


--------------------------------------------------------------------------------
2. قرار البناء من الصفر وعزل مساحة العمل
--------------------------------------------------------------------------------

قرار Zain (19 ديسمبر 2026): ASCEND يتبني من الصفر. القرار ده بيلغي القاعدة
القديمة "ممنوع إعادة البناء من الصفر".

- المشروع القديم D:\ASCEND-STUDY-V21-CLEAN يفضل مرجع للقراءة فقط. ممنوع
  تعديله أو حذف أي حاجة فيه أو الاتصال بقاعدة بياناته.
- مساحة العمل الجديدة: مجلد جديد فاضي يحدده Zain (الاقتراح:
  D:\ASCEND-STUDY-V3). قبل الإنشاء: اتأكد إن المسار مش مستخدم، وإن فيه مساحة
  كافية. المسار الافتراضي مفوض عند إرسال أمر البدء؛ إذا كان مستخدمًا اختر مجلدًا جديدًا فاضيًا مجاورًا وسجل المسار، ولا تستبدل أي ملفات.
- Git Repository محلي جديد. قاعدة بيانات PostgreSQL، Docker Project، Ports
  وVolumes مستقلة تمامًا عن المشروع القديم.
- مسموح تقرا من المشروع القديم: المواصفات، PHASE-MAP.md، ملفات المحتوى
  (StudyGuide وExams وExamsSolutions)، المهارات والوكلاء الموجودين. ممنوع تنسخ
  منه أسرار أو بيانات مستخدمين أو قواعد بيانات حقيقية.
- الكود القديم مش أساس. لو حاجة فيه مفيدة، اكتبها من جديد بشكل نظيف واختبرها.


--------------------------------------------------------------------------------
3. المستخدمين والأدوار وتعدد المستأجرين
--------------------------------------------------------------------------------

الأدوار في المعمارية من أول يوم:
- student: مساحته الشخصية، المواد، الجلسات، التقدم، الامتحانات، الخطة، المراجعة.
- teacher: إدارة طلابه، المحتوى التعليمي، التقييمات، الواجبات، متابعة التقدم.
- institution_admin: المستخدمين والمدرسين والطلاب، البرامج، التحليلات، الصلاحيات.
- owner: صاحب المستأجر (Tenant) وكل صلاحياته.

ابدأ باختبار owner وstudent ثم فعّل teacher وinstitution_admin ضمن نفس التنفيذ المستمر؛ الأدوار الأربعة مطلوبة في التسليم النهائي.

النموذج:
- Users، Tenants، Tenant Memberships (مستخدم + مستأجر + دور).
- Role-Based Access Control في الـBackend على كل Endpoint.
- PostgreSQL Row-Level Security على كل جدول فيه tenant_id.
- إدارة جلسات آمنة على السيرفر (القسم 14).

ما تفترضش قواعد نهائية لإنشاء المؤسسات أو لتعدد العضويات. استخدم حسابات
اصطناعية للعرض، وسجّل الافتراضات كقرارات مفتوحة.


--------------------------------------------------------------------------------
4. المواد السبع وقواعد المحتوى
--------------------------------------------------------------------------------

المواد:
1. Switching
2. Processors
3. Computer Services
4. Databases
5. Visual Basic
6. Windows Systems
7. Technical Reports

مصادر المحتوى المعتمدة فقط: StudyGuide، Exams، ExamsSolutions.

- ممنوع اختراع محتوى منهج.
- كل معلومة امتحانية في التطبيق لازم تكون مربوطة بمصدرها (ملف + صفحة أو قسم).
- لو الملفات الأصلية مش متاحة: استخدم محتوى اصطناعي واضح التصنيف بعلامة
  "محتوى تجريبي — ليس من المنهج" لاختبار المحركات فقط، وما تدّعيش إنه مطابق
  للمنهج.

لكل مادة: أدوات تعلم خاصة بيها، أنواع أسئلة خاصة، أسلوب شرح خاص، نماذج تفاعلية
خاصة، وتقييم خاص.


--------------------------------------------------------------------------------
5. الوحدات العشر (Application Modules)
--------------------------------------------------------------------------------

الأسماء دي هي التقسيم التنفيذي للنسخة الجديدة. سجل أي اختلاف مع المرجع القديم دون تعطيل التنفيذ.

M1 — Home & Dashboard
  ملخص اليوم، المهام القادمة، التقدم الدراسي، مؤشرات الأداء، توصيات CORTEX،
  إجراءات سريعة، Bento Layout تفاعلي.

M2 — Study Environment
  Focus Mode، جلسة دراسة بمؤقت، عارض الدروس وPDF، ملاحظات، Highlights، تقدم
  الجلسة، مذاكرة من غير مشتتات.

M3 — Smart Learning
  Tutor تعليمي، شرح تفاعلي، Active Recall، Self-Explanation، ربط المفاهيم،
  تصحيح الإجابات، تشخيص التعلم، Mastery Map.

M4 — Materials & Knowledge
  مكتبة المواد، تنظيم الأبواب والفصول، إدارة PDF، البحث، علاقات المعرفة، مصدر
  كل معلومة.

M5 — Exams & Assessments
  بنك أسئلة، محاكاة امتحان بوقت، أسئلة تكيفية، تصحيح، تحليل الأداء، اكتشاف
  الضعف، تحليل الأخطاء المتكررة.

M6 — Study Planner
  خطة يومية وأسبوعية، تقويم، توزيع الوقت، جدولة المراجعة، موازنة الحمل،
  تخطيط حسب الطاقة، وGamification هادي (سلاسل أيام، إنجازات) من غير شكل ألعاب.

M7 — Memory & Revision
  Flashcards، مراجعة متباعدة، خرائط ذهنية، تقنيات الحفظ (Mnemonics، قصر
  الذاكرة)، Interleaving، مراجعة المواضيع الضعيفة.

M8 — Teacher & Institution Studio
  لوحة المدرس ولوحة المعهد، بناء الدروس والأسئلة، الواجبات، التقييمات، متابعة
  الطلاب، تحليلات أكاديمية، الصلاحيات.

M9 — Interactive Knowledge & Simulation
  معمل 2D و3D، مخططات تفاعلية، محاكاة علمية لكل مادة، Knowledge Graph لعلاقات
  المفاهيم.

M10 — CORTEX & Intelligence
  الذكاء التعليمي الموحد: توصيات متكيفة، تشخيص التعلم، اختيار استراتيجية
  المذاكرة، ذكاء التقدم، اكتشاف الفجوات.

كل وحدة = Feature Folder في الـFrontend + خدمات Backend ذات حدود واضحة؛ لا يلزم تطابق عدد وحدات المنتج مع عدد وحدات Backend
(القسم 13). مافيش وحدة بتقرا جداول وحدة تانية مباشرة، بل عبر واجهة Service
موثقة.


--------------------------------------------------------------------------------
6. طريقة المذاكرة (Learning Engine)
--------------------------------------------------------------------------------

التقنيات اللي المحرك مبني عليها:
Active Recall، Spaced Retrieval، Interleaving، Chunking، Semantic Encoding،
Visual Encoding، Multisensory Learning، Self-Explanation، Feynman Technique،
Mind Mapping، Mnemonics، Retrieval Cues، Pareto Principle، Error-Based Learning.

مسار جلسة التعلم (بالترتيب، وكل خطوة حالة في State Machine):
1. تحديد هدف الجلسة.
2. شرح جزء صغير (Chunk).
3. عرض نموذج تفاعلي لو المفهوم محتاجه.
4. توقف.
5. أسئلة Active Recall.
6. انتظار إجابة الطالب. ممنوع كشف الإجابة قبل محاولته.
7. تحليل الإجابة.
8. تصحيح الأخطاء.
9. إعادة شرح النقط الضعيفة بأسلوب مختلف.
10. ربط الجزء الجديد بالأجزاء السابقة.
11. تحديث الخريطة الذهنية.
12. جدولة المراجعة.

محرك المراجعة المتباعدة:
- الجدول الأساسي (قابل للتخصيص من الإعدادات): بعد 1 يوم، 4 أيام، 7 أيام،
  14 يوم، شهر (30 يوم)، شهرين (60 يوم).
- التكيف حسب: الدقة، زمن الإجابة، الثقة اللي الطالب بيحددها، تكرار نفس الخطأ،
  صعوبة المفهوم، أداء المراجعات السابقة.
- مسموح استخدام ts-fsrs كخوارزمية جدولة تحت الجدول الأساسي، بشرط إن الجدول
  الأساسي يفضل هو الإعداد الافتراضي وإن المنطق كله متغطي باختبارات.
- ممنوع ادعاء "ذكاء تكيفي" من غير منطق حقيقي واختبارات بتثبته.

تصميم الأسئلة:
- أنواع: اختيار من متعدد، صح وغلط مع تعليل، إكمال، ترتيب خطوات، مطابقة، سؤال
  مقالي قصير، سؤال على محاكاة (غيّر المدخل وتوقع الناتج)، تتبع كود (Visual
  Basic)، كتابة SQL (Databases).
- كل سؤال مربوط بمفهوم ومصدر ومستوى صعوبة.


--------------------------------------------------------------------------------
7. المحاكاة التعليمية (Simulation Engine)
--------------------------------------------------------------------------------

المحاكاة عنصر أساسي في التعلم، مش زينة.

محرك محاكاة موحد:
- Simulation State واحدة مشتركة، يقرا منها عارض 2D وعارض 3D.
- Play، Pause، Replay، Reset، Step Forward، Step Backward، Timeline.
- مدخلات تفاعلية، التحكم في السرعة، تسميات توضيحية، سجل أحداث، تحقق من صحة
  الحالة.
- المنطق مكتوب كدوال نقية (Pure Functions) ومختبر لوحده بعيد عن الرسم.
- ممنوع تكون المحاكاة أنيميشن مسجل مسبقًا؛ لازم تتفاعل مع مدخلات الطالب
  وتطلع نتايج صحيحة.
- عارض 2D (SVG/CSS، وKonva لو احتجنا Canvas) متاح عند تنفيذ المحاكاة.
  عارض 3D (Three.js / React Three Fiber) عند اكتمال منطق المحاكاة، مع 2D Fallback دايمًا.

أمثلة لكل مادة (تتطابق مع المنهج قبل اعتمادها):
- Switching: Ethernet Frames، جدول MAC Addresses، Switch Forwarding، VLANs،
  Network Topologies، STP، Packet Flow. (ابدأ بها للتحقق من المحرك.)
- Processors: CPU Architecture، Registers، ALU، Fetch–Decode–Execute، Memory
  Hierarchy، Data Flow.
- Computer Services: مكونات الهاردوير، تجميع الكمبيوتر، التوصيلات، سيناريوهات
  أعطال.
- Databases: ER Diagrams، الجداول والعلاقات، Primary/Foreign Keys، تنفيذ SQL
  (PGlite أو sql.js داخل المتصفح)، Normalization، Transactions.
- Visual Basic: Forms، Controls، Events، Variables، Conditions، Loops، تتبع
  تنفيذ البرنامج خطوة خطوة.
- Windows Systems: File Systems، Processes، إدارة الذاكرة، صلاحيات المستخدمين،
  إعدادات النظام.
- Technical Reports: هيكل التقرير، تسلسل المستند، تنظيم المعلومات، الكتابة
  التقنية، Report Builder تفاعلي.


--------------------------------------------------------------------------------
8. CORTEX — الذكاء التعليمي
--------------------------------------------------------------------------------

- CORTEX هو طبقة القرار اللي بتجمع بيانات الأداء من كل الوحدات وتطلع:
  توصيات، تشخيص، اختيار استراتيجية، أولويات المراجعة، اكتشاف الفجوات.
- يبدأ بقواعد صريحة ومختبرة (Rule-Based + Scoring) قبل أي نموذج لغوي.
- سياسة التكلفة صفر: ممنوع أي AI Provider مدفوع. لو احتجنا نموذج لغوي، يكون
  محلي ومجاني ومناسب لموارد الجهاز، واختياري، وبموافقة Zain.
- كل توصية بتظهر للطالب لازم يكون معاها "ليه" (السبب المبني على بياناته).
- ممنوع "Fake AI Intelligence": أي حاجة مش مبنية على منطق حقيقي تتصنف
  NOT IMPLEMENTED.


--------------------------------------------------------------------------------
9. نظام التصميم (Design System)
--------------------------------------------------------------------------------

9.1 الرؤية
Liquid Glass، Bento Grid، Spatial UI، 3D Soft Realism، Glassmorphism محسوب،
Editorial Typography، Sophisticated Minimalism، High-End Product Design.
التصميم: Premium، Elegant، Modern، Intelligent، Calm، Immersive، Distinctive،
Accessible.

9.2 الممنوع
شكل رخيص، Dashboard نمطي شكله AI، نيون زيادة، شكل ألعاب، تدرجات عشوائية،
Glow زيادة، زخرفة من غير وظيفة، كروت متكررة بنفس الشكل، شاشات زحمة،
قوالب مدفوعة. Google Stitch ممنوع. مكتبات Material UI وAnt Design وChakra UI
ممنوعة. Magic UI وAceternity كاملين ممنوعين (مكونات منفردة تتراجع وتتعدل).

9.3 السلطة
- ADE هو مصدر: Design Tokens، Typography، Spacing، Radius، Shadows، قواعد
  الألوان، قواعد الحركة، قواعد المكونات، قواعد الإتاحة.
- Figma هو مرجع: Layout، تكوين الشاشات، User Flows، Interaction Flows، البنية
  المتجاوبة.
- عند التعارض: Figma يتعدل ليطابق ADE.
- التوكنز تتعرّف مرة واحدة (CSS Variables + Tailwind v4 @theme) وكل مكون بيقرا
  منها. ممنوع ألوان أو مسافات مكتوبة يدويًا جوه المكونات.

9.4 الهوية اللونية النهائية: Aurora Glass
Aurora Glass هي الهوية المطلوبة في مواصفات البناء الحالية. الأحمر الدموي ليس الاتجاه الحالي. التصميم السابق المبني على Aurora Glass لم ينل القبول البصري؛ اعتماد اللوحة لا يعني اعتماد ذلك التصميم. اعرض نموذجًا بصريًا جديدًا قبل تثبيت الشكل النهائي.

الوضع الداكن (الافتراضي): فضاء عميق. الوضع الفاتح: زجاج جليدي.

اللوحة الأساسية:
  Midnight   #0B1026   خلفية الوضع الداكن، ونص الوضع الفاتح
  Indigo     #6366F1   اللون الأساسي للعلامة
  Aurora     #38D9CE   الـAccent في الوضع الداكن
  Lavender   #A78BFA   لون ثانوي
  Ice Blue   #BBDFFF   توهج الوضع الفاتح
  Silver     #D8E2F0   حدود وأسطح
  Cloud      #F5F7FF   خلفية الوضع الفاتح، ونص الوضع الداكن
  White      #FFFFFF

درجات مساعدة للتباين (لازمة عشان WCAG AA):
  Indigo Strong  #4F46E5   للنص والأزرار الممتلئة على الأبيض (تباين ~6.3:1)
  Aurora Deep    #0F766E   للـAccent في الوضع الفاتح (تباين ~5.4:1 على Cloud)

Semantic Tokens — الوضع الداكن:
  canvas           = Midnight
  ink              = Cloud
  ink-muted        = #B8C3D9
  glass            = rgb(255 255 255 / 0.06)
  glass-strong     = rgb(255 255 255 / 0.10)
  glass-border     = rgb(216 226 240 / 0.16)
  glass-highlight  = rgb(255 255 255 / 0.14)
  accent           = Aurora      accent-ink = Midnight
  accent-soft      = rgb(56 217 206 / 0.14)
  secondary        = Lavender
  focus            = Aurora
  danger           = #FDA4AF     danger-soft = rgb(253 164 175 / 0.12)
  glow-1/2/3       = Indigo 35% / Aurora 22% / Lavender 22%

Semantic Tokens — الوضع الفاتح:
  canvas           = Cloud
  ink              = Midnight
  ink-muted        = #475069
  glass            = rgb(255 255 255 / 0.62)
  glass-strong     = rgb(255 255 255 / 0.82)
  glass-border     = rgb(11 16 38 / 0.10)
  glass-highlight  = rgb(255 255 255 / 0.90)
  accent           = Indigo Strong   accent-ink = White
  accent-soft      = rgb(99 102 241 / 0.12)
  secondary        = Aurora Deep
  focus            = Indigo Strong
  danger           = #B42318     danger-soft = rgb(180 35 24 / 0.08)
  glow-1/2/3       = Ice Blue 90% / Aurora 18% / Lavender 20%

القيم دي هي نقطة البداية. التوكنز النهائية بتتثبت في ADE، وأي تعديل عليها
لازم يحافظ على تباين WCAG 2.2 AA (4.5:1 للنص العادي، 3:1 للنص الكبير وعناصر
الواجهة) ويتقاس فعليًا ويتسجل.

قواعد الألوان:
- قاعدة 60-30-10: 60% Canvas وأسطح زجاجية، 30% Ink ونصوص، 10% Accent.
- التوهج (Aurora Glow) في الخلفية فقط، كتدرجات Radial هادية وثابتة، مش على
  كل كارت.
- اللون مش الوسيلة الوحيدة لنقل المعنى (حالة الخطأ = لون + أيقونة + نص).
- كل لون حالة (نجاح، تحذير، خطأ، معلومة) له نسخة داكنة وفاتحة متحقق من
  تباينها.

9.5 المادة الزجاجية (Glass Material)
- سطح زجاجي واحد هو مادة التطبيق: خلفية glass، حد glass-border، Radius 24px،
  Inner Highlight علوي 1px، ظل ناعم كبير،
  backdrop-filter: blur(22px) saturate(140%).
- Fallback لو المتصفح ما بيدعمش backdrop-filter: خلفية glass-strong معتمة.
- ممنوع زجاج فوق زجاج فوق زجاج (أقصى طبقتين).

9.6 الخطوط
- الخط العربي والأساسي: IBM Plex Sans Arabic (أوزان 400 و500 و600 و700)
  عبر Fontsource، مستضاف محليًا.
- Line-height للعربي 1.7 على الأقل في النصوص.
- Editorial Typography: عناوين كبيرة واضحة، تسلسل هرمي واضح، مقاس نص أساسي
  16px على الموبايل.
- الأرقام: أرقام غربية (0-9) في الواجهة العربية كافتراض، قابل للتغيير من
  الإعدادات (سجّلها كقرار).

9.7 المسافات والشكل
- Scale مسافات بخطوة 4px (4، 8، 12، 16، 24، 32، 48، 64).
- Radius: زجاج 24px، أدوات تحكم 14px، Pills كاملة الاستدارة.
- أهداف اللمس 44×44px على الأقل.
- استخدم CSS Logical Properties فقط (margin-inline، padding-block، inset-inline)
  عشان RTL.

9.8 المكونات
- الأساس: shadcn/ui فوق Radix Primitives، معدلة بالكامل على توكنز Aurora Glass
  وبتدعم RTL. الأيقونات: Lucide. الإشعارات: Sonner.
- كل مكون له حالات: default، hover، focus-visible، active، disabled، loading،
  error، empty، success.
- Storybook (أو صفحة Design System داخلية) فيها كل المكونات في الوضعين واللغتين.

9.9 التخطيط
- Bento Grid للشاشات الرئيسية، بأحجام كروت مختلفة حسب أهمية المحتوى.
- Mobile First: يشتغل من 360px لحد 1920px.
- Navigation: Bottom Bar على الموبايل، Sidebar على الشاشات الكبيرة.

9.10 الـ3D (Soft Realism)
- الهدف: عنصر 3D رئيسي واحد في الشاشة الرئيسية لما يخدم وظيفتها، خفيف ومحسّن
  ومعناه واضح.
- حمّل WebGL عند الحاجة فقط وبعد تحقق ميزانية الأداء.
- Low-Poly لما يناسب، Adaptive DPR، Render On Demand، مشهد WebGL تقيل واحد بس
  في الشاشة، 2D Fallback للأجهزة الضعيفة ولـprefers-reduced-motion.
- أصول مجانية فقط: Poly Haven، ambientCG، Kenney، Khronos glTF Sample Assets،
  أو Blender. ضغط بـglTF Transform وmeshoptimizer.


--------------------------------------------------------------------------------
10. نظام الحركة (Global Motion System)
--------------------------------------------------------------------------------

الحركة موجودة في كل تفاعل، ووظيفتها توضيح اللي حصل، مش الإبهار.

أربع مستويات:
  Micro      110ms   ضغط الأزرار، toggles، hover، focus
  Component  180ms   فتح وقفل القوائم، الكروت، الـModals، التبويبات
  Screen     240ms   الانتقال بين الشاشات، Shared Element Transitions
  Hero 3D    حسب الحاجة   مشاهد 3D والمحاكاة التعليمية (ممكن أطول لما الشرح
             يحتاج)

Easing الأساسي: cubic-bezier(0.22, 1, 0.36, 1). التوكنز:
--duration-micro، --duration-component، --duration-screen، --ease-out.

يغطي: Page Transitions، Shared Element Transitions، Modals، Navigation، Button
Feedback، Card Interactions، Loading، Empty، Success، Error، Progress، Charts،
Educational Animations.

القواعد:
- prefers-reduced-motion: كل الحركات تتحول لـ fade سريع أو تتلغي، والمحاكاة
  تشتغل خطوة خطوة من غير حركة مستمرة.
- وضع أداء منخفض (Low Performance Mode) يدوي وتلقائي حسب الجهاز.
- أوقف أي حركة خارج الشاشة.
- حرك transform وopacity بس، مش width/height/top/left.
- ممنوع Lenis وSpline.

المكتبات حسب الحاجة:
- الحركة الأساسية: CSS Transitions/Animations، SVG، View Transitions API لما تكون
  مدعومة، وMotion for React.
- المحاكاة الثنائية: Konva/React Konva لمحاكاة 2D على Canvas لو SVG مش كفاية، وXYFlow
  للمخططات.
- المحاكاة الثلاثية: Three.js، React Three Fiber، Drei، React Postprocessing (بحذر).
- GSAP مؤجل لحد ما يتثبت إن فيه حاجة ما تتعملش من غيره، وبموافقة.
- ممنوع Motion+ وMotionScore (مدفوعين).


--------------------------------------------------------------------------------
11. العربية وRTL والترجمة
--------------------------------------------------------------------------------

- Arabic First: dir="rtl" و lang="ar" افتراضيًا، مع مفتاح للإنجليزية LTR.
- i18next / react-i18next لكل النصوص، من غير أي نص مكتوب جوه المكونات.
- المصطلحات التقنية الإنجليزية تظهر صح جوه النص العربي (Bidirectional Text
  مع unicode-bidi / <bdi> عند الحاجة).
- CSS Logical Properties فقط.
- ما تعكسش الأيقونات اللي ماينفعش تتعكس (مثلًا أيقونات التشغيل، الساعة،
  العلامات التجارية)، واعكس الأسهم الاتجاهية.
- رسائل التحقق في الفورمات بالعربي وواضحة.
- الرسوم البيانية والخرائط الذهنية بتدعم RTL.
- اختبر النصوص المختلطة عربي/إنجليزي في كل شاشة.
- نصوص الواجهة: قصيرة، بالعربي الواضح، الفعل في الأول على الأزرار.


--------------------------------------------------------------------------------
12. التقنيات الثابتة (Fixed Tech Stack)
--------------------------------------------------------------------------------

Frontend:
  React 19، TypeScript (strict)، Vite، Tailwind CSS v4، PWA
  (vite-plugin-pwa + Workbox)، React Router، TanStack Query أو ما يعادله
  لطلبات الـAPI، Zustand لحالة الواجهة المحلية، XState لـState Machines
  (جلسة التعلم والمحاكاة)، i18next، idb/Dexie للتخزين المحلي غير الحساس.

Backend:
  Python 3.13، FastAPI، SQLAlchemy 2، Alembic، Pydantic v2، psycopg 3،
  PostgreSQL 17، httpx للاختبارات.

الاختبارات والجودة:
  Vitest، React Testing Library، Playwright، axe-core، Lighthouse، fast-check،
  Pytest، Hypothesis، ESLint، Prettier، Ruff، mypy.

الأمان:
  gitleaks، semgrep، pip-audit، bandit، osv-scanner، npm audit.
  مرجعية: OWASP ASVS وOWASP Cheat Sheet Series.

المعمارية:
  Modular Monolith، Domain-Oriented Modules، Typed API Contracts، Separation
  of Concerns، Secure Multi-Tenancy.

ممنوع:
  Next.js بدل Vite، Microservices، Electron، Material UI، Ant Design، Chakra UI،
  أي خدمة خارجية مدفوعة أو مش ضرورية.


--------------------------------------------------------------------------------
13. المعمارية وهيكل المشروع
--------------------------------------------------------------------------------

13.1 هيكل المجلدات
  /
  ├─ api/                         Backend (FastAPI)
  │  ├─ ascend_api/
  │  │  ├─ core/                  config، db، security، sessions، csrf،
  │  │  │                         rate_limit، audit، errors، tenancy
  │  │  ├─ modules/
  │  │  │  ├─ identity/           users، tenants، memberships، auth، rbac
  │  │  │  ├─ academic/           subjects، chapters، concepts، sources
  │  │  │  ├─ materials/          documents، pdf، search
  │  │  │  ├─ learning/           sessions، recall، explanations، mastery
  │  │  │  ├─ assessment/         questions، exams، attempts، grading
  │  │  │  ├─ planner/            plans، calendar، gamification
  │  │  │  ├─ memory/             cards، reviews، scheduler، mindmaps
  │  │  │  ├─ studio/             teacher، institution، assignments
  │  │  │  ├─ simulation/         simulation definitions، runs، events
  │  │  │  └─ cortex/             signals، rules، recommendations
  │  │  └─ main.py
  │  ├─ migrations/               Alembic
  │  ├─ scripts/                  إنشاء الأدوار، البيانات التجريبية
  │  └─ tests/
  ├─ web/                         Frontend (React)
  │  ├─ src/
  │  │  ├─ app/                   router، providers، layout، shell
  │  │  ├─ ds/                    design system: tokens، components، motion
  │  │  ├─ features/              home، study، learning، materials، exams،
  │  │  │                         planner، memory، studio، simulation، cortex
  │  │  ├─ sim-engine/            المحرك الموحد: state، steps، renderers
  │  │  ├─ api/                   client مولد من OpenAPI
  │  │  ├─ i18n/                  ar، en
  │  │  └─ pwa/
  │  ├─ public/                   manifest، icons
  │  └─ e2e/                      Playwright
  ├─ docs/                        DECISIONS.md، PHASE-MAP.md، API.md،
  │                               SECURITY.md، PERFORMANCE.md، REFERENCES.md
  ├─ .github/workflows/           CI
  └─ docker-compose.yml           Postgres 17 للتطوير

13.2 قواعد الحدود
- كل Module عنده: models، schemas (Pydantic)، service، router، tests.
- Module ما يعملش import من جوه Module تاني إلا عن طريق service عام موثق.
- الـFrontend يتكلم مع الـBackend عن طريق Client مولد من OpenAPI فقط
  (Typed API Contracts). أي تغيير في العقد = إعادة توليد + اختبار عقد.

13.3 البيانات الأساسية (تتوسع حسب الاعتماديات)
  tenants، users، tenant_memberships (role)، sessions (token_hash فقط)،
  audit_events، subjects، chapters، concepts، sources (ملف + صفحة)،
  documents، study_sessions، recall_attempts، mastery_states، questions،
  exams، exam_attempts، answers، plans، plan_items، cards، reviews،
  mindmaps، assignments، simulation_runs، simulation_events،
  cortex_signals، recommendations.
  كل جدول فيه بيانات مستأجر: tenant_id NOT NULL + RLS Policy + Index.

13.4 الـAPI
- كل الـEndpoints تحت /api/v1.
- أخطاء موحدة بصيغة واحدة (code، message مترجمة، details) من غير تسريب تفاصيل
  داخلية.
- Pagination وFilters موحدة.
- توثيق تلقائي (OpenAPI) + docs/API.md.


--------------------------------------------------------------------------------
14. الأمان (Security by Design)
--------------------------------------------------------------------------------

- كلمات السر: Argon2id.
- الجلسات: Session Token عشوائي على السيرفر في Cookie
  (HttpOnly، Secure، SameSite=Lax أو Strict، Path=/). السيرفر بيخزن
  SHA-256 للتوكن بس. انتهاء صلاحية + تدوير عند الدخول + تسجيل خروج يلغي
  الجلسة فعليًا.
- CSRF: Double-Submit Token + تحقق من Origin على كل طلب بيغير بيانات.
- Rate Limiting على الدخول وعلى الـEndpoints الحساسة (Store مشترك قبل تشغيل
  أكتر من Process).
- RBAC على كل Endpoint، واختبار لكل دور مسموح وممنوع.
- عزل المستأجرين: PostgreSQL RLS على كل جدول، والتطبيق بيتصل بدور ascend_app
  مش SUPERUSER ومن غير BYPASSRLS. أدوار منفصلة للـMigrations وللتطبيق.
  لو الدخول محتاج يقرا المستخدم قبل معرفة المستأجر: دوال SECURITY DEFINER ضيقة
  ومراجعة.
- اختبار عزل المستأجرين باتصال مباشر بدور التطبيق (مش من خلال الـAPI بس):
  مستخدم من مستأجر ب ما يقدرش يشوف ولا يعدل أي صف لمستأجر أ.
- ممنوع أي Auth Token في LocalStorage أو SessionStorage. LocalStorage للثيم
  واللغة فقط.
- Input Validation على كل مدخل (Pydantic + Zod أو ما يعادله في الواجهة).
- Secret Redaction في الـLogs. ممنوع طباعة كلمات سر أو توكنز.
- Audit Events لكل دخول، فشل دخول، تغيير صلاحيات، تغيير بيانات حساسة.
- Security Headers: CSP صارمة، X-Content-Type-Options، Referrer-Policy،
  Permissions-Policy، frame-ancestors.
- رفع الملفات (PDF): تحقق من النوع والحجم، تخزين خارج مجلد الويب، أسماء
  عشوائية، ومن غير تنفيذ أي محتوى.
- الأسرار في متغيرات بيئة فقط، و.env.example من غير قيم حقيقية، وgitleaks في
  CI.
- بيانات اصطناعية فقط في التطوير والاختبار.


--------------------------------------------------------------------------------
15. الـPWA والعمل من غير إنترنت
--------------------------------------------------------------------------------

- Installability على الموبايل والكمبيوتر: Manifest كامل (اسم عربي، أيقونات
  بكل المقاسات + maskable، theme_color وbackground_color من Aurora Glass،
  dir="rtl"، lang="ar").
- Service Worker:
  * Offline Shell (الواجهة تفتح من غير نت وتقول بوضوح إنك أوفلاين).
  * ممنوع تخزين أي رد API خاص بالمستخدم أو بيانات حساسة في Cache الـSW.
  * Update Handling: إشعار "فيه نسخة جديدة" وزرار تحديث.
- Network Status ظاهر للمستخدم.
- Session Handling صحيح بعد الرجوع من الأوفلاين.
- عند استكمال سياسة الخصوصية: مزامنة محلية مدروسة لبيانات غير حساسة (مثلًا مسودات
  الملاحظات) بموافقة.


--------------------------------------------------------------------------------
16. الأداء وقيود الجهاز
--------------------------------------------------------------------------------

الجهاز المستهدف للتطوير: لابتوب Windows برام حوالي 7.28 GiB.

بوابات الموارد (تتفحص قبل أي مهمة تقيلة):
- أقل رام فاضية للمهام التقيلة: 1.5 GiB (الهدف 2 GiB).
- أقل مساحة فاضية على C: 5 GiB.
- المهام التقيلة بالتتابع، مش بالتوازي. ما تشغلش كل الوكلاء مع بعض.
- ما تشغلش Background Services مش لازمة.
- لو البوابة مش متحققة: وقّف وبلّغ، ما تكملش.

هندسة الأداء:
- Route-Based Code Splitting، Lazy Loading، Dynamic Imports.
- Virtualized Lists للقوائم الطويلة.
- أصول محسنة (صور حديثة، خطوط subset).
- Queries كفؤة وIndexes مناسبة، ومافيش N+1.
- Request Cancellation، Caching محسوب.
- تقليل حجم الـJavaScript: الحزمة الأولى (Initial JS) هدفها أقل من 200KB
  gzip، وأي مكتبة 3D ما تتحملش إلا في الشاشات اللي محتاجاها.
- 3D On-Demand Rendering.

قيس فعليًا وسجل في docs/PERFORMANCE.md: Startup Time، Build Time، Bundle Size،
RAM، CPU، Frame Rate، API Latency، أداء الـQueries، Core Web Vitals (LCP أقل من
2.5s، INP أقل من 200ms، CLS أقل من 0.1 كأهداف). ممنوع اختراع أرقام.


--------------------------------------------------------------------------------
17. سياسة التكلفة صفر (Zero-Cost Policy)
--------------------------------------------------------------------------------

كل أداة وخدمة ومكتبة لازم تكون مجانية للاستخدام المطلوب.
ممنوع: Paid APIs، Paid SaaS، MCP Servers مدفوعة، أي حاجة بتطلب كارت ائتمان،
قوالب أو أصول مدفوعة، AI Providers مدفوعين، Google Stitch، Motion+، MotionScore.
- Open-Source وLocal-First كأولوية.
- Free Tier مش معناه استخدام مجاني من غير حدود: اقرا الحدود.
- قبل إضافة أي تبعية: تحقق من الترخيص (ممنوع AGPL في الكود الأساسي، زي
  PyMuPDF)، والتكلفة، والصيانة، والحجم، وسجّل ده في docs/REFERENCES.md.


--------------------------------------------------------------------------------
18. الاختبارات وبوابات الجودة
--------------------------------------------------------------------------------

دورة TDD: RED → VERIFY RED → GREEN → REFACTOR → VERIFY.

لازم يتغطي:
Unit، Integration، Database، Security، API Contract، Component، End-to-End،
Accessibility (axe-core بدون مخالفات serious/critical)، Responsive (360px،
768px، 1280px)، سلوك الحركة وreduced-motion، صحة منطق المحاكاة، سلوك
الأوفلاين، قابلية تثبيت الـPWA، عزل المستأجرين، Regression.

قواعد:
- ممنوع تعديل اختبار عشان يخبي خلل.
- الاختبار المتخطى (skipped) مش نجاح.
- ممنوع اختبار Alembic Downgrade على أي قاعدة بيانات حقيقية.
- Property-Based Tests (fast-check / Hypothesis) لمنطق الجدولة والمحاكاة
  والأمان.

بوابات الجودة (لازم تعدي قبل اعتماد التغيير المتعلق بها):
- Type-check (tsc، mypy) نضيف.
- Lint (ESLint، Ruff) نضيف.
- كل الاختبارات ناجحة.
- Build ناجح.
- npm audit وpip-audit وosv-scanner من غير ثغرات high/critical.
- gitleaks نضيف.
- axe نضيف على الشاشات الجديدة.
- CI محلي يشغل نفس البوابات مع PostgreSQL 17؛ جهز إعداد GitHub Actions دون تشغيل خارجي أو رفع ملفات.


--------------------------------------------------------------------------------
19. قائمة متطلبات التسليم ومعايير القبول — ليست مراحل أو بوابات موافقة
--------------------------------------------------------------------------------

الأساس وحماية المشروع وحوكمة الأدوات
  التسليمات: مساحة عمل جديدة معزولة، Git، هيكل المجلدات، Docker Compose
  لـPostgres 17، أدوات الجودة والـCI، docs/ (DECISIONS، PHASE-MAP،
  REFERENCES، SECURITY، PERFORMANCE)، جرد فعلي للمهارات والـMCP والوكلاء
  المتاحين، فحص الموارد.
  القبول:
  - المشروع القديم ما اتلمسش (git status هناك نضيف، ومافيش ملفات اتغيرت).
  - npm run lint/test/build وpytest شغالين على مشروع فاضي وناجحين.
  - بوابات CI المحلية تعدي على أول Commit؛ تشغيل GitHub Actions الخارجي مؤجل حتى إذن النشر.
  - جرد الأدوات حقيقي (أسماء موجودة فعلًا على القرص)، مش أرقام تاريخية.

الهوية والصلاحيات وتعدد المستأجرين وعقود التثبيت
  التسليمات: tenants وusers وmemberships وsessions وaudit_events، Migrations،
  أدوار Postgres منفصلة، RLS، Argon2id، جلسات Cookie، CSRF، Rate Limiting،
  RBAC (owner وstudent فعالين)، عقود الدخول والخروج وإدارة الأعضاء والإعدادات والتثبيت. التنفيذ البصري لشاشات الدخول والرئيسية التجريبية وManifest وService Worker في الشريحة العمودية التالية، ضمن أول مسار تشغيل متكامل.
  لا تجعل الدخول يعتمد على WebGL أو AI أو وحدات دراسية.
  القبول:
  - اختبار عزل مستأجرين مباشر على دور التطبيق ناجح.
  - التطبيق مش متصل كـSUPERUSER.
  - مافيش توكنز في LocalStorage (اختبار E2E بيتأكد).
  - كل Endpoint عليه اختبار RBAC مسموح وممنوع.
  - عقود الدخول والتثبيت موثقة ومختبرة؛ اختبار التباين في الشريحة العمودية.

First Vertical Slice (إلزامية في أقرب وقت بعد تأسيس الدخول)
  PWA Installation + Mobile Login + Demo Data، من أول التثبيت لحد الدخول
  وعرض الرئيسية بالبيانات التجريبية على موبايل حقيقي. محاكاة Playwright دليل على التجاوب فقط وليست إثبات تثبيت فعلي. عند غياب الجهاز سجل اختبار التثبيت الحقيقي BLOCKED.
  القبول:
  - التطبيق بيتثبت (Installable) ويفتح Standalone.
  - الدخول على الموبايل شغال والجلسة بتفضل بعد قفل وفتح التطبيق.
  - الواجهة عربية RTL صح، وفيه حسابات تجريبية لمستأجرين اتنين.
  - Frontend وBackend متكاملين فعليًا (مش Mock).

القلب الأكاديمي والواجهة
  التسليمات: subjects وchapters وconcepts وsources، المواد السبع، M1 Home &
  Dashboard (Bento)، Shell كامل (Navigation موبايل وديسكتوب)، مكتبة مكونات
  كاملة، نظام الحركة (Micro/Component/Screen)، حالات Empty/Loading/Error.
  القبول: المواد السبع ظاهرة ومربوطة بالبيانات، كل شاشة جديدة معدية axe
  وResponsive وreduced-motion، صفحة Design System فيها كل المكونات.

المواد والمستندات
  التسليمات: M4 Materials & Knowledge: رفع وإدارة PDF، عارض PDF.js، تنظيم
  الأبواب، بحث نصي، ربط كل معلومة بمصدرها. M2 Study Environment الأساسي
  (Focus Mode، جلسة بمؤقت، ملاحظات، Highlights).
  (docling وocrmypdf لاستخراج النص اختياريين هنا وبموافقة.)
  القبول: رفع PDF آمن ومختبر، البحث بيرجع نتائج بمصدرها، الملاحظات معزولة لكل
  مستأجر ومستخدم.

محرك التعلم وأول محاكاة تفاعلية
  التسليمات: M3 Smart Learning: مسار الجلسة الـ12 خطوة كـState Machine،
  Active Recall، Self-Explanation، تصحيح، Mastery Map. محرك المحاكاة الموحد
  (State مشتركة، Timeline، Step، Reset) وأول محاكاة: Switching (MAC Table
  + Forwarding) بعارض 2D.
  القبول: الإجابة ما بتظهرش قبل المحاولة (اختبار)، منطق المحاكاة مختبر لوحده
  بحالات صحيحة وخاطئة، المحاكاة بتتفاعل مع مدخلات الطالب.

الامتحانات والتقييم
  التسليمات: M5: بنك أسئلة بأنواعه، محاكاة امتحان بوقت، أسئلة تكيفية، تصحيح،
  تحليل أداء، اكتشاف ضعف.
  القبول: الامتحان بيكمل بعد انقطاع الشبكة من غير ضياع إجابات مسلمة، التصحيح
  مختبر، تحليل الضعف مبني على بيانات حقيقية.

التخطيط والـGamification
  التسليمات: M6 Study Planner، M7 Memory & Revision (Flashcards، المراجعة
  المتباعدة بالجدول الأساسي + التكيف، خرائط ذهنية)، Gamification هادي.
  القبول: الجدولة مختبرة بـProperty-Based Tests، الجدول الأساسي قابل للتخصيص،
  الخطة بتوازن الحمل وبتحترم الوقت المتاح.

استوديو المدرس والمعهد
  التسليمات: تفعيل teacher وinstitution_admin، M8: إدارة الطلاب، المحتوى،
  الواجبات، التقييمات، التحليلات الأكاديمية، الصلاحيات.
  القبول: مصفوفة RBAC كاملة مختبرة للأربع أدوار، المدرس بيشوف طلابه بس، عزل
  المستأجرين لسه ناجح.

البحث والمعرفة والتجارب ثلاثية الأبعاد
  التسليمات: M9: Knowledge Graph، مخططات تفاعلية (XYFlow)، عارض 3D للمحاكاة
  على نفس الـState، عنصر 3D Soft Realism في الشاشات الرئيسية، محاكاة لباقي
  المواد، بحث محسّن.
  القبول: كل مشهد 3D عنده 2D Fallback، Render On Demand، مشهد تقيل واحد في
  الشاشة، Frame Rate مقاس ومسجل على اللابتوب المستهدف، حجم الحزمة الأولى ما
  زادش (الـ3D Lazy).

CORTEX
  التسليمات: M10: إشارات الأداء من كل الوحدات، قواعد وScoring، توصيات بسبب
  واضح، تشخيص الفجوات، اختيار استراتيجية المذاكرة، ظهور التوصيات في M1.
  القبول: كل توصية ليها اختبار بيثبت إنها نتيجة منطق حقيقي، ومافيش أي AI
  مدفوع.

الـPWA للإنتاج، الأداء، الأمان، الإطلاق
  التسليمات: تقوية الـPWA (Update Handling، Offline Shell، مزامنة محدودة)،
  تحسين الأداء، مراجعة أمان كاملة مقابل OWASP ASVS، تقارير نهائية، Known
  Limitations، دليل تشغيل ونشر (النشر نفسه بموافقة).
  القبول: Lighthouse Performance/Accessibility مقاس ومسجل، وقابلية تثبيت PWA مثبتة باختبار مستقل، صفر ثغرات
  high/critical، كل الاختبارات ناجحة، تقرير أمان وأداء حقيقيين.

هذه قائمة قبول وظيفية واحدة. لا تتوقف بين بنودها؛ نفذ الاعتماديات تلقائيًا واستمر في الأعمال المستقلة عند وجود عائق، مع تسجيله وعدم تجاوز شروط الأمان.


--------------------------------------------------------------------------------
20. الأدوات والمهارات والـMCP والمستودعات
--------------------------------------------------------------------------------

قواعد عامة:
- Progressive Skill Loading: حمّل المهارة لما المهمة تحتاجها بس.
- قبل استخدام أي مهارة: اتأكد إنها موجودة فعلًا (اسم SKILL.md على القرص).
- ما تستعدش سكريبتات محظورة أو معزولة، وما تثبتش مهارة بتنزل Binaries أو
  بتشغل أوامر عند التحميل من غير مراجعة. افحص المهارات الجديدة بـSkillSpector.
- قراءة README مش استخدام فعلي. وجود MCP مش دليل على نجاح استدعائه.

20.1 Skills
- التخطيط والتنفيذ: superpowers (brainstorming، writing-plans،
  executing-plans، test-driven-development، systematic-debugging،
  verification-before-completion)، karpathy-guidelines.
- التصميم: impeccable (المراجعة الأساسية للتصميم، بعد فحص الأمان)،
  taste-skill (بعد فحص الأمان)، frontend-design، hallmark، web-design-guidelines،
  composition-patterns.
- React والأداء: react-best-practices، react-view-transitions.
- الحركة: Motion AI Kit (المجاني فقط)، Emil Kowalski skills (emil-design-eng،
  animate، review-animations)، educational-motion-review.
- المكونات: shadcn skill.
- العربي: ascend-arabic-rtl، arabic-ux-microcopy.
- Figma: figma-use، figma-generate-design، figma-generate-library،
  figma-design-to-code، figma-implement-motion، figma-code-connect
  (figma-3d-transforms وfigma-shaders عند الحاجة للـ3D).
- 3D: Three.js skills (CloudAI-X/threejs-skills) عند الحاجة للـ3D.
- مهارات ascend-* المخصصة (مثلًا ascend-master-orchestrator،
  ascend-project-guard، ascend-architecture، ascend-zero-cost-guard،
  ascend-quality-gates، ascend-security-baseline، ascend-pwa): طابق أسماءها
  مع الموجود فعلًا قبل الاستخدام.
- مستبعدة لحد ما تعدي فحص الأمان: UI/UX Pro Max.

20.2 MCP Servers
  Figma MCP (التصميم والتوكنز والـFlows)، Context7 (توثيق المكتبات المحدث)،
  Playwright MCP (اختبار الواجهة)، Chrome DevTools MCP (الأداء والذاكرة
  والأخطاء)، GitHub MCP (Read-Only)، Motion Docs، Shadcn MCP، DeepWiki،
  Microsoft Learn، tldraw، SkillSpector.
  مؤجل: Blender MCP (موارد الجهاز). Firecrawl للمراجع فقط.

20.3 Plugins
  Figma، Context7، GitHub، Firecrawl، Frontend UI Engineering، A11y Enforcer،
  Playwright، Figma to Code، وحزم Zain الشخصية (Zain GitHub Skills، Zain
  Antigravity Port، Zain Study Ultimate، Zain OS Quest Skills).
  خارج النطاق: إضافات Google Workspace، Next.js & Tailwind Website Design.

20.4 المستودعات حسب الاستخدام (تتثبت عند الحاجة فقط)
- المكونات والتصميم: shadcn-ui/ui، radix-ui/primitives، lucide-icons/lucide،
  emilkowalski/sonner، storybookjs/storybook، amzn/style-dictionary،
  fontsource/fontsource، tailwindlabs/tailwindcss.
- مراجع حركة (للإلهام وتتراجع مكون مكون): DavidHDev/react-bits،
  magicuidesign/magicui، ibelick/motion-primitives، animate-ui/animate-ui.
- حركة 2D: motiondivision/motion، konvajs/react-konva، xyflow/xyflow، d3/d3،
  airbnb/lottie-web، juliangarnier/anime (مؤجلة: greensock/GSAP،
  motion-canvas، manim كأدوات إنتاج فيديو مش مكتبات تطبيق).
- 3D: mrdoob/three.js، pmndrs/react-three-fiber، pmndrs/drei،
  pmndrs/react-postprocessing، donmccurdy/glTF-Transform، zeux/meshoptimizer،
  dimforge/rapier، google/model-viewer، theatre-js/theatre.
- محاكاة المواد (مراجع تعليمية للقراءة، مش للنسخ): network-simulator،
  NetVision-3D، NetVisualizer، network-visualizer، fetchcpu، logisim-evolution،
  vrEmu6502، virtual-os-simulator، OS-Simulator، OScope.
- معامل تعليمية: electric-sql/pglite، sql-js/sql.js، microsoft/monaco-editor،
  ueberdosis/tiptap أو facebook/lexical، clauderic/dnd-kit، tldraw/tldraw
  (تحقق من ترخيصه قبل الاستخدام).
- الذكاء التعليمي: open-spaced-repetition/ts-fsrs، statelyai/xstate،
  apache/echarts أو recharts/recharts (مراجع: anki، h5p).
- PDF: mozilla/pdf.js، docling (اختياري)، ocrmypdf (اختياري).
  مستبعد: PyMuPDF (AGPL).
- PWA والتخزين: vite-pwa/vite-plugin-pwa، GoogleChrome/workbox،
  jakearchibald/idb، dexie، i18next/react-i18next.
- الاختبار والجودة: vitest، playwright، pytest، react-testing-library،
  axe-core، lighthouse، fast-check، hypothesis، eslint، prettier، ruff، mypy.
- الأمان: gitleaks، semgrep، pip-audit، bandit، osv-scanner، OWASP ASVS،
  OWASP Cheat Sheets.
- Backend: fastapi، sqlalchemy، alembic، pydantic، psycopg، httpx، zustand.

ما تثبتش كل المكتبات مرة واحدة. كل مكتبة تدخل لما المهمة تحتاجها، بعد فحص
الترخيص والحجم والحاجة، وتتسجل في docs/REFERENCES.md.

غير مناسب للمشروع: Next.js، Electron، Material UI، Ant Design، Chakra UI،
Spline، Lenis، Google Stitch، Motion+، MotionScore، Magic UI وAceternity
كاملين.


--------------------------------------------------------------------------------
21. الوكلاء (Subagents)
--------------------------------------------------------------------------------

الوكلاء الثمانية، بيشتغلوا بالتتابع مش بالتوازي (قيود الرام):
1. software-architect: المعمارية، قاعدة البيانات، حدود الوحدات، عقود الـAPI.
2. full-stack-engineer: التنفيذ Frontend وBackend والتكامل.
3. ui-ux-director: الهوية، نظام التصميم، الـFlows، التجاوب، الإتاحة.
4. motion-design-agent: حركة 2D و3D، الانتقالات، Microinteractions، أداء
   الحركة.
5. visual-explanation-agent: النماذج التعليمية التفاعلية والمحاكاة.
6. zain-study-tutor: منهجية التعلم، Active Recall، الأسئلة، المحتوى التعليمي.
7. testing-agent: TDD، Integration، E2E، منع الـRegression.
8. security-auditor: الدخول، الصلاحيات، عزل المستأجرين، الخصوصية، Threat
   Modeling.

لو أداة استدعاء الوكلاء متاحة، استخدمها فعليًا وسجل Conversation IDs الحقيقية.
لو مش متاحة: نفذ الدور بنفسك وقول صراحة إن مفيش وكيل اتستدعى. ممنوع محاكاة
استدعاء وكيل وادعاء إنه حصل.


--------------------------------------------------------------------------------
22. قواعد منع التزييف (Anti-Fabrication)
--------------------------------------------------------------------------------

ممنوع:
Fake Test Results، Fake Tool Calls، Fake Agent Invocation، Fake Conversation IDs،
Fake Repository Usage، Fake Security Claims، Fake Performance Metrics،
Fake AI Intelligence، Fake PWA Installation، Fake Completion Reports،
Static UI Presented as Functional Application.

كل ميزة لازم يكون ليها حالة واحدة من دول:
  PASS             منفذة ومختبرة وفيه دليل (أمر + ناتج).
  FAIL             معيار أو اختبار فشل فعليًا.
  NOT IMPLEMENTED  مش منفذة.
  NOT VERIFIED     منفذة ومش مختبرة.
  BLOCKED          الاختبار أو التنفيذ متوقف لسبب محدد (اذكره).
  DEFERRED         متأجلة لمرحلة محددة.
ولا حالة غير PASS تتحسب نجاح.

الدليل المقبول: الأمر اللي اتشغل + جزء من الناتج الحقيقي + رقم الـCommit.


--------------------------------------------------------------------------------
23. تقرير نهائي واحد وسجل داخلي
--------------------------------------------------------------------------------
حدّث سجل التنفيذ تلقائيًا بعد كل مهمة، دون مطالبة Zain بمراجعة أو موافقة. اعرض تقريرًا نهائيًا واحدًا عند اكتمال الأعمال الممكنة: المتطلبات وحالاتها، أدلة الاختبارات، الأمان والأداء، الأدوات والوكلاء، القرارات، العوائق، وأوامر التشغيل. لا تعلن اكتمال المنتج إن بقي شرط إلزامي غير مثبت.

24. الافتراضات والتفويض
--------------------------------------------------------------------------------
المسار الافتراضي D:\ASCEND-STUDY-V3 بشرط أن يكون جديدًا. الوحدات العشر في هذا الملف هي نطاق التنفيذ. الأرقام الغربية افتراضيًا وقابلة للتغيير. CORTEX يبدأ بقواعد محلية. لا تسجيل عام؛ حسابات اصطناعية وعضويات صريحة. لا نشر خارجي. المحتوى المفقود يستبدل ببيانات اختبار موسومة فقط. استخدم Figma في ملف مستقل مصرح به؛ إذا تعذر الوصول استمر في الأعمال غير المعتمدة عليه وسجل العائق. لا تعدل ملفات خارج نطاق التفويض.

25. ابدأ الآن
--------------------------------------------------------------------------------
اقرأ الملف كاملًا، افحص الموارد والصلاحيات والمسار، وافحص المرجع القديم للقراءة فقط إن توفر. أنشئ مساحة العمل الجديدة وGit وقائمة مهام داخلية حسب الاعتماديات، ثم ابدأ التنفيذ فورًا دون انتظار اعتماد خطة. نفذ أول مسار متكامل للدخول وPWA مبكرًا ثم جميع الوحدات والاختبارات والتحسينات. لا تتوقف عند مجرد خطة أو scaffold أو واجهة. لا تطلب موافقات دورية. اسأل فقط عند ضرورة إذن فعلي، تكلفة، نشر خارجي، معالجة بيانات حقيقية، إجراء غير قابل للتراجع أو قرار جوهري لا يمكن حسمه بأمان. عند عائق موارد أو أداة استمر في المهام المستقلة الآمنة، وتوقف فقط إذا لم يبق عمل آمن ممكن.

26. عقد التنفيذ المستمر من برومبت واحد
--------------------------------------------------------------------------------
Carbon 4 High هو الوكيل الأساسي عند توفره؛ الموديلات البديلة للمقارنة في مساحة مستقلة ما لم يقرر Zain غير ذلك. احفظ هذه المواصفات داخل المشروع وحدث docs/BUILD-STATE.json بعد كل مهمة: task_id، قائمة المهام، الاعتماديات، الحالات، آخر commit، أدلة الاختبارات، القرارات والعوائق والخطوة التالية. عند استئناف جلسة اقرأ السجل وgit status وتابع دون إعادة البناء أو طلب برومبت جديد. لا تدّع العمل في الخلفية بعد انتهاء الجلسة. لا تتجاوز صلاحيات النظام أو بوابات الموارد. لا تستبدل المهام المحجوبة بواجهات وهمية.

27. الحوكمة الآلية والأدلة
--------------------------------------------------------------------------------
استفد من منظومة المشروع القديم للقراءة فقط؛ baseline تاريخي d949ddf8fb186067c6a4a1f1f557fa2425cb8024، وليس خط أساس للنسخة الجديدة. الأعداد التاريخية: 73 مهارة مشروع، 150 مدخل سجل، 100 رابط مرجعي، 8 وكلاء معتمدين، 3 workflows، 6 أنواع hooks، 17 اختبار حوكمة. أعد الجرد ولا تفترض أنها متاحة في البيئة الجديدة.
أنشئ أو انقل بعد مراجعة الأمان والترخيص ضمن التفويض ملفات الحوكمة المكافئة: TOOLCHAIN-REGISTRY.json، TOOL-ROUTING-MATRIX.md، AGENT-RESPONSIBILITY-MATRIX.md، REPOSITORY-USAGE-MATRIX.md، TOOL-USAGE-LOG.jsonl، TOOLCHAIN-COVERAGE.md داخل docs/governance. استخدم scripts/verify_toolchain_governance.py وgovernance_hook.py واختبارات مستقلة عند ملاءمتها. افحص دعم المضيف الفعلي للـhooks والـworkflows قبل اعتمادها. Workflows: tool_routing، task_verification، phase_acceptance (للتحقق النهائي فقط إن كان موجودًا، دون فرض موافقات دورية). لا تعتبر التشغيل اليدوي إثباتًا للتشغيل الأصلي. Hooks ذات Fail-Open ليست حدودًا أمنية.
قبل كل مهمة: task_id فريد، نطاق، مهارات إلزامية، أدوات ووكلاء مناسبون، مراجع، موارد، معايير قبول. بعد المهمة: سجل أدلة مرتبطة بنفس task_id، نتائج الاختبارات، الملفات المعدلة، commit، وحالة كل شرط. ارفض الأدلة العابرة للمهام والتكرار والاستدعاءات المختلقة. لا تسجل أسرارًا أو نصوصًا حساسة. احسب تغطية الأدوات الإلزامية المطبقة والمثبتة / إجمالي الأدوات الإلزامية المناسبة؛ الأدوات المحجوبة تبقى في المقام. لا تعني التغطية الكاملة جودة التطبيق. إذا تعذر استدعاء أداة إلزامية سجل BLOCKED ولا تستبدلها بصمت. لا تثبت كل الأدوات ولا تحمل كل المهارات في السياق. افصل INSTALLED / DISCOVERED / AVAILABLE / VERIFIED / INVOKED / APPLIED / VALIDATED / BLOCKED / DEFERRED / QUARANTINED / NOT APPLICABLE.

28. تفاصيل تشغيل وأمان لا يجوز تجاوزها
--------------------------------------------------------------------------------
سياسة الدخول: لا تسجيل ذاتي عام؛ إنشاء owner عبر CLI محلي بمدخل كلمة مرور مخفي، دون أسرار في argv أو history. جلسات تجريبية: خمول 7 أيام وحد مطلق 30 يومًا، إبطال عند تغيير كلمة المرور أو الصلاحيات، ومراجعة قبل الإنتاج. لا تعتمد مددًا إدارية طويلة دون مراجعة. استخدم HTTPS في تجربة الهاتف؛ لا تعطل Secure cookies لتجاوز مشكلة التثبيت. افصل صلاحيات migration عن التطبيق، وامنع SUPERUSER وBYPASSRLS وملكية جداول المستأجر لدور التطبيق. استخدم FORCE RLS عند الحاجة، tenant context محدود بالمعاملة، تحقق من العضوية على السيرفر، واختبر عدم تسرب السياق عبر connection pool. راجع search_path وREVOKE EXECUTE FROM PUBLIC لدوال SECURITY DEFINER. اختبر القراءة والكتابة والحذف والعلاقات العابرة للمستأجرين، وغياب tenant context، وتبديل الأدوار.
اختبارات PostgreSQL: قاعدة اختبار منفصلة ومؤقتة، دور محدود، منفذ وDocker project وnetwork مستقلون، opt-in صريح وDSN اختبار فقط، تحقق من هوية قاعدة البيانات وعلامة اختبار قبل migrations أو downgrade. لا fallback إلى قاعدة التطبيق. SQLite ليس دليل RLS. لا تشغل أو توقف أو تحذف حاويات المشروع القديم. اختبر رفع PDF ضد تجاوز المسار والحجم والملفات غير الصالحة، ولا تنفذ JavaScript داخل PDF. لا تشغل SQL الطالب على قاعدة التطبيق؛ استخدم sandbox منفصل بحدود وقت وذاكرة. محاكاة Visual Basic وWindows تعليمية معزولة لا تنفذ أوامر النظام الحقيقي.
الامتحان: السيرفر مرجع الوقت والدرجات؛ حفظ إجابات مؤكد بمعرفات idempotency ومنع تكرار التسليم. عند انقطاع الشبكة وضح الإجابات غير المؤكدة؛ لا تدّع حفظها دون دليل. لا تخزن إجابات حساسة أو محتوى خاص في SW cache. أي حفظ محلي دائم لبيانات الطالب يحتاج سياسة خصوصية وموافقة.

29. خريطة الشاشات والتدفقات ومعايير الإنجاز الوظيفي
--------------------------------------------------------------------------------
الشاشات العامة: الدخول، انتهاء الجلسة، منع الوصول، اختيار المستأجر عند تعدد العضويات، التثبيت، حالة الشبكة، الإعدادات، صفحة خطأ واستعادة. لا تعرض التسجيل العام.
M1: الرئيسية، تفاصيل التقدم، المهام اليوم، التوصيات مع أسبابها. كل بطاقة تفتح مسارًا حقيقيًا. M2: اختيار مادة/باب، جلسة التركيز، عارض المصدر، محرر ملاحظات، ملخص الجلسة واستئنافها. M3: اختيار مفهوم، شرح، سؤال، إدخال إجابة، تغذية راجعة، إعادة شرح، خريطة إتقان. M4: المكتبة، تفاصيل الملف، البحث، صفحة المصدر، إدارة المستندات حسب الصلاحية. M5: بنك الأسئلة، إعداد الامتحان، محاولة مؤقتة، التسليم، النتائج، مراجعة الأخطاء. M6: اليوم، الأسبوع، التقويم، تعديل التوفر، إعادة التخطيط، سجل الإنجازات. M7: قائمة المراجعات المستحقة، جلسة البطاقات، تقييم الاسترجاع، خريطة ذهنية، تاريخ المراجعات. M8: لوحة المدرس، الطلاب المصرح بهم، محرر المحتوى والأسئلة، الواجبات، نتائج الطلاب، لوحة المؤسسة وإدارة العضويات. M9: قائمة المعامل، تفاصيل المحاكاة، عارض 2D/3D، لوحة المدخلات، timeline، خريطة المعرفة. M10: التشخيص، التوصيات، تفسير التوصية، إعدادات الاستراتيجية وسجل القرارات.
لكل شاشة: مسار URL، صلاحيات، عقد API، حالات loading/empty/error/offline/success، RTL/LTR، keyboard/focus، اختبارات وظيفية وتجاوب. لا أزرار بلا وظيفة ولا بيانات ثابتة توصف بأنها حقيقية. المحتوى التجريبي موسوم دائمًا. اعرض خريطة Figma للشاشات والتدفقات قبل تنفيذ التصميم المعتمد، في ملف مستقل ومصرح به. إذا تعذر Figma سجل العائق ولا تدّع إنجازه. ADE هنا مرجع هندسي للتوكنز والقواعد؛ إن لم توجد أداة ADE مستقلة، اقترح تمثيلًا محليًا موثقًا ولا تدّع اتصالًا بخدمة.

30. تفاصيل التعلم والتخطيط والمصادر
--------------------------------------------------------------------------------
استخدم مكتبة Study Library الحالية للقراءة فقط عند إتاحتها، سبعة مجلدات مواد ومصادر StudyGuide وExams وExamsSolutions. لا تضف مصادر منهج جديدة تلقائيًا. افصل المحتوى الأصلي عن المحتوى المشتق والتجريبي. احتفظ بمعرف المصدر والصفحة وإصدار الاستخراج، واعرض درجة الثقة عند OCR غير واضح. لا تخترع نصًا غير مقروء. افصل بنك الأسئلة عن الإجابات على مستوى API حتى لا تكشف الحلول قبل المحاولة.
أسلوب الشرح عربي مصري مبسط مع المصطلح الإنجليزي وتعريفه، أجزاء قصيرة مترابطة، سؤال لماذا وكيف، استرجاع دون الرجوع للشرح، تصحيح محدد ثم إعادة اختبار، خريطة ذهنية عربية متراكمة. قيّم الإجابة وفق rubric مرتبط بالمصدر؛ الإجابات المقالية غير القابلة للتقييم الموثوق تحال للمراجعة ولا تعطى درجة مختلقة. دعم قراءة النص بصوت عند توفر وسيلة محلية مناسبة اختياري، ولا تدّع توفر صوت معين.
المراجعات: حدد صراحة نقطة انطلاق كل موعد (جلسة التعلم أو المراجعة السابقة)، استخدم timezone المستخدم وتواريخ تقويمية للشهر والشهرين أو إعدادًا موثقًا للأيام، واختبر التكرار والتأخير وتغير المنطقة الزمنية. لا تسمح للخوارزمية بتجاوز إعدادات المستخدم بصمت. التخطيط يدعم 7 مواد، ساعات عمل ودراسة قابلة للتعديل، أولويات الامتحانات، المراجعات المستحقة، فترات الراحة والنوم؛ لا يفرض الحرمان من النوم أو عقوبات على فوات الجلسة. لا يضمن 100% درجات.

31. قبول الإصدار النهائي وتسليم التشغيل
--------------------------------------------------------------------------------
سلّم source code، lockfiles، migrations، seed اصطناعي، أوامر تشغيل Windows موثقة، .env.example بلا أسرار، مخطط معماري وERD، OpenAPI، دليل الأدوار، Design System وFigma المصرح به، motion tokens، سجل مصادر وتراخيص، تقارير الاختبارات والأمان والأداء، سجل الحوكمة، Known Limitations، دليل backup/restore، دليل PWA للهاتف، وخطة نشر دون نشر فعلي. اختبر التشغيل من نسخة نظيفة داخل مساحة الاختبار. لا تعتبر نجاح build دليل تشغيل كامل. تحقق من المسارات الأساسية من الدخول إلى جلسة تعلم ومراجعة وامتحان وتوصية ومن عزل المستأجرين. اربط كل متطلب في هذا الملف بمعيار قبول ودليل في docs/REQUIREMENTS-TRACEABILITY.md. لا تغلق الإصدار إذا بقي شرط إلزامي FAIL أو BLOCKED أو NOT VERIFIED. أي هدف أداء غير محقق يسجل مع قياسه وخطة علاجه؛ لا تخترع قياسات. لا تنشر ولا ترفع ملفات أو بيانات دون موافقة.

================================================================================
END OF ASCEND STUDY MASTER BUILD PROMPT
================================================================================
