# المرحلة الثالثة — تقرير فحص المستودع (Task A)

> **الغرض:** فحص إلزامي قبل أي تعديل (وفق القسم 3 من برومبت المرحلة الثالثة).
> **التاريخ:** 2026-11-16
> **الحالة:** مكتوب — يعتمد على قراءة ملفات المستودع فعلياً.
>
> ⚠️ **إفصاح:** **لا يوجد اتصال فعلي بقاعدة بيانات.** كل ما يخص الجداول/RLS/الاختبارات
> أدناه مبني على ملفات `supabase/migrations` و`seed.sql` **المكتوبة ولم تُشغَّل**.
> لم يُفحَص مخطط حي ولا بيانات حية، ولا يُدَّعى خلاف ذلك.

> ### 🟢 تحديث الحالة (2026-11-17) — الحاجبان #1 و#3 زالا
>
> بعد كتابة هذا التقرير، جُهِّزت بيئة Supabase السحابية (`heodsehjieqfdvccelxc`)
> وطُبِّقت الترحيلات فعلياً عبر Management API. لذلك:
>
> - **البند #1 (لا بيئة قاعدة بيانات):** ✅ **زال** — 18 جدولاً، 38 سياسة، RLS على
>   الجميع، و88/88 اختبار pgTAP ناجح. انظر `docs/phase-2/07-test-report.md`
>   و`docs/phase-3/01-environment-setup.md`.
> - **البند #3 (تعارض الأسماء):** ✅ **حُسِم** — اعتُمدت الأسماء الفعلية للجداول
>   (مثل `role_assignments` و`permissions` المنفصل)، وهي المُطبَّقة فعلاً.
> - بقية البنود (#2 مصادقة محاكاة، #4 صفحات ناقصة، #5 لا إطار اختبار، #6 خطر
>   `handle_new_user`، #8 رموز Seed) لا تزال **قائمة** وموضع عمل المهام B→G.
> - **ملاحظة أمنية إضافية:** أثناء التحقق اكتُشفت ثغرة تصعيد نطاق في سياسات
>   `UPDATE` وأُصلحت (انظر `07-test-report.md` القسم 5).

---

## 1. بنية المشروع الفعلية

```
التطبيق/
├── src/
│   ├── app/                 (App Router — 33 مساراً)
│   │   ├── (auth)/          login, register, forgot-password
│   │   ├── (public)/        الرئيسية, about, announcements
│   │   ├── admin/           لوحة الإدارة (11 صفحة)
│   │   ├── delegate/        مساحة المندوب (5 صفحات)
│   │   └── student/         مساحة الطالب (9 صفحات)
│   ├── components/          مكتبة مكوّنات (35 مكوّناً): ui, layout, feedback, tables, navigation, providers
│   ├── features/            منطق الميزات (admin, auth, students, delegates, announcements, notifications, shared)
│   ├── data/mock/           بيانات تجريبية محلية (12 ملفاً)
│   ├── lib/                 supabase, auth, permissions, validation, format, heading, utils
│   └── types/               index.ts (أنواع الواجهة), database.ts (أنواع القاعدة)
├── supabase/
│   ├── migrations/          001–009 (مكتوبة، غير مُشغَّلة)
│   ├── seed.sql             بيانات التأسيس (مكتوبة، غير مُشغَّلة)
│   ├── config.toml          إعداد CLI (مكتوب، غير مُختبَر)
│   └── tests/               اختبارات pgTAP 01–05 (مكتوبة، غير مُشغَّلة)
├── tests/                   unit/, integration/ (فارغة) + README
├── docs/                    phase-2/, PHASE_2_REPORT.md, ...
└── package.json
```

**ملاحظة على `features/`:** المجلد يستخدم صيغة **الجمع** (`features/`) خلافاً للهيكل
الاسترشادي المفرد (`feature/`) في بعض الوثائق؛ وهو نمط مقصود موثّق من المرحلة صفر.

---

## 2. التقنيات والإصدارات المكتشفة

| العنصر | القيمة |
| --- | --- |
| Next.js | 16.4.6 (App Router) |
| React | 19.3.0 |
| TypeScript | ^5 |
| Tailwind CSS | 4.3.3 |
| ESLint | ^9 (`eslint-config-next`) |
| `@supabase/supabase-js` | ^2.119.0 |
| `@supabase/ssr` | ^0.12.7 |
| lucide-react | ^1.73.0 |
| Node | v24.20.0 (بيئة التطوير) |
| مدير الحزم | npm 11.19.0 (lockfile موجود) |

**الأوامر المتاحة فعلاً (`package.json`):** `dev`, `build`, `start`, `lint` فقط.
**لا يوجد:** `typecheck` كسكربت (يُشغَّل `npx tsc --noEmit` يدوياً)، ولا test runner.

---

## 3. الجداول (من الترحيلات المكتوبة — غير مُشغَّلة)

18 جدولاً في `public`:

`universities`, `colleges`, `departments`, `majors`, `levels`, `cohorts`,
`sections`, `academic_years`, `semesters`, `profiles`, `students`, `roles`,
`permissions`, `role_permissions`, `role_assignments`, `delegate_assignments`,
`student_enrollments`, `audit_logs`.

> **لم تُنشأ فعلياً** — مكتوبة في `supabase/migrations/002`–`006`.

**ما هو غير موجود (مؤجل للمرحلة الرابعة):** `courses`, `course_offerings`,
`schedules`, `lectures`, `announcements`, `announcement_targets`, `resources`,
`exams`, `academic_calendar_events`.

---

## 4. العلاقات التي تم التحقق منها (من الترحيلات، لا من قاعدة حية)

- التسلسل: `universities → colleges → departments? → majors → levels → cohorts → sections`.
- `majors.department_id` اختياري + قيد مركّب يمنع ربط تخصص بقسم من كلية أخرى.
- قيود `UNIQUE (id, <parent_id>)` على كل مستوى لتمكين مفاتيح مركّبة للعزل.
- `profiles.id → auth.users.id` (1:1)، `students.id → profiles.id` (1:1).
- `role_assignments` و`delegate_assignments` بنطاق متسلسل اختياري (`*_scope_chain_chk`).
- `student_enrollments` تاريخي + فهرس فريد جزئي لانتساب سارٍ واحد لكل طالب.

---

## 5. سياسات RLS الحالية (مكتوبة — غير مُتحقَّق منها)

- RLS مكتوب على الجداول الـ18 في `008_enable_rls_and_policies.sql`.
- **لا سياسة `DELETE`** في أي جدول (أرشفة منطقية فقط).
- الكتابة على `role_assignments`/`delegate_assignments`/`student_enrollments`
  **عبر RPC فقط** (`SECURITY DEFINER`).
- Storage: حاويتان خاصتان (`avatars`, `academic-files`) في `009_storage_policies.sql`.

---

## 6. الصلاحيات وآلية تكليف المندوب

- الأدوار: `system_admin`, `university_admin`, `college_admin`, `delegate`, `student`.
- 14 صلاحية ذرّية (`academic.*`, `students.*`, `delegates.*`, `roles.*`, `audit.read`).
- كتالوج مرآة في الكود: `src/lib/permissions/catalog.ts`.
- دوال: `is_system_admin`, `has_permission`, `can_access_scope` (+ مغلّفات),
  `can_access_student`، وإجراءات `assign_role`, `assign_delegate`,
  `revoke_delegate`, `set_student_enrollment`.
- **لم تُختبر** أي منها على قاعدة حية.

---

## 7. مسارات الواجهات الموجودة (33)

| المجال | المسارات |
| --- | --- |
| عام | `/`, `/about`, `/announcements` |
| مصادقة | `/login`, `/register`, `/forgot-password` |
| طالب | `/student`, `/student/schedule`, `/student/courses`, `/student/exams`, `/student/library`, `/student/announcements`, `/student/calendar`, `/student/notifications`, `/student/profile` |
| مندوب | `/delegate`, `/delegate/schedules`, `/delegate/announcements`, `/delegate/resources`, `/delegate/exams` |
| إدارة | `/admin`, `/admin/universities`, `/admin/colleges`, `/admin/departments`, `/admin/majors`, `/admin/levels`, `/admin/cohorts`, `/admin/sections`, `/admin/students`, `/admin/delegates`, `/admin/roles` |

**حالة الربط الحقيقية:** كل صفحات الإدارة والمندوب والطالب **مبنية على
`src/data/mock`** (CRUD محلي بلا حفظ)، والمصادقة **محاكاة** (`use-simulated-submit.ts`).
`src/lib/supabase/{client,server}.ts` موجودة لكنها **غير مستخدمة** في أي مسار.

---

## 8. الاختبارات المتاحة ونتائجها قبل التعديل

| الاختبار | الأمر | النتيجة |
| --- | --- | --- |
| pgTAP (قيود/RLS/Storage) | `supabase test db` / `run-tests.mjs` | ✅ **88/88 ناجح** (2026-11-17، عبر Management API) |
| TypeScript | `npx tsc --noEmit` | ✅ ناجح (آخر تشغيل بعد المرحلة الثانية) |
| ESLint | `npm run lint` | ✅ ناجح |
| Build | `npm run build` | ✅ ناجح (33 مساراً) |
| Unit/Integration/E2E | — | ❌ **غير موجودة** (لا إطار اختبار مثبّت) |

---

## 9. النواقص والتعارضات والمخاطر

| # | النوع | الوصف | الأثر |
| --- | --- | --- | --- |
| 1 | **حاجب** | لا بيئة قاعدة بيانات (لا CLI/Docker/psql، ولا مشروع) | لا يمكن تطبيق الترحيلات ولا اختبار RLS، ولا ربط الواجهات ببيانات حقيقية |
| 2 | **حاجب** | لا مصادقة فعلية موصولة (النماذج محاكاة) | لا يمكن بناء جلسات/حماية مسارات حقيقية ولا اختبار العزل |
| 3 | تعارض هيكلي | جداول Phase 3 مكتوبة بأسماء تختلف عن المرجعية (`role_assignments` مقابل `user_roles`؛ لا جدول `permissions` منفصل في بعض القوائم) | يجب اعتماد الأسماء الفعلية لا المرجعية |
| 4 | ناقص | لا صفحات إدارة لـ`academic-years` و`semesters` و`audit-logs` وتفاصيل الطالب/تكليفات المندوب | مطلوبة في المرحلة الثالثة (القسم 11.2) |
| 5 | ناقص | لا إطار اختبار مثبّت | القسم 14 يطلب unit/integration/permissions tests |
| 6 | خطر بيانات | `profiles`/`students` تعتمد على Trigger `handle_new_user` غير مُختبَر | إنشاء الحسابات قد يفشل عند أول تشغيل |
| 7 | توثيق | "ملخص مشروع بوابتي الجامعية v1.0" غير موجود في المشروع | اعتمدنا على برومبتات المراحل |
| 8 | مؤقت | رموز/أسماء Seed مؤقتة (`SABA`/`AF`/`FIN`, أسماء الدفعات) | تحتاج اعتماد المالك |

---

## 10. ما يمكن إعادة استخدامه وما يحتاج تطويراً

**قابل لإعادة الاستخدام كما هو:**
- مكتبة المكوّنات (35 مكوّناً) ونظام التصميم والهوية البصرية.
- تخطيطات المساحات (`DashboardLayout`، القوائم الجانبية، Breadcrumbs).
- طبقات `lib/auth`, `lib/permissions`, `lib/validation`, `lib/supabase`.
- أنواع `src/types/database.ts`.
- الترحيلات 001–009 (تُطبَّق عند توفّر بيئة).

**يحتاج تطويراً في المرحلة الثالثة:**
- استبدال `data/mock` بمصدر Supabase حقيقي عبر طبقة خدمات خادمية.
- مصادقة فعلية + حماية مسارات حسب الدور.
- صفحات إدارة ناقصة: السنوات، الفصول، سجل العمليات، تفاصيل الطالب، تكليفات المندوبين.
- ربط النماذج بعمليات Server Actions/Route Handlers مع تحقق خادمي.
- إطار اختبار + اختبارات وحدة/تكامل/صلاحيات.

---

## 11. خطة التنفيذ المقترحة (مرتبة حسب الاعتماديات)

| المهمة | المحتوى | تعتمد على |
| --- | --- | --- |
| **B** | سدّ فجوات القاعدة/الأمن (مراجعة الترحيلات، RPC، RLS) | بيئة قاعدة بيانات |
| **C** | الهيكل الأكاديمي (جامعات → شعب + سنوات وفصول) | B |
| **D** | الطلاب والملف الشخصي والانتساب التاريخي | C |
| **E** | المندوبون والتكليفات + RBAC | C |
| **F** | لوحة الإدارة مربوطة فعلياً بقاعدة البيانات | C, D, E |
| **G** | سجل العمليات + الاختبارات + إصلاح الأخطاء | الكل |

---

## 12. الحاجز الحاسم قبل المتابعة

تتطلب المرحلة الثالثة — وفق معايير قبولها (القسم 15) — **تطبيق الترحيلات فعلياً**
و**اختبار RLS فعلياً** و**ربط الواجهات ببيانات حقيقية**.

> ### 🟢 مُحدَّث (2026-11-17): الحاجز الأول زال
>
> - **تطبيق الترحيلات فعلياً:** ✅ تم على البيئة السحابية (001–009 + seed).
> - **اختبار RLS فعلياً:** ✅ تم — 88/88 اختبار pgTAP، مع إصلاح ثغرة تصعيد نطاق.
> - **ربط الواجهات ببيانات حقيقية:** ⏳ **لم يبدأ** — هذا جوهر المهام B→F، ويحتاج
>   أولاً **مصادقة فعلية** (البند #2) لاختبار العزل من الواجهة.
>
> **التالي:** تنفيذ B→G على البيئة الحقيقية.
