# المرحلة الرابعة — تقرير فحص المستودع (المرحلة الفرعية A)

> **الغرض:** فحص إلزامي قبل أي تعديل، وفق القسم 4 من برومبت المرحلة الرابعة.
> **التاريخ:** 2026-11-18
> **الحالة:** مكتوب — يعتمد على قراءة ملفات المستودع فعلياً **وعلى فحص مباشر لقاعدة
> البيانات الحية** على البيئة السحابية.
>
> ✅ **إفصاح عن طريقة الفحص:** هذه المرة **يوجد اتصال فعلي بقاعدة البيانات**. فُحص
> المخطط الحي عبر Supabase Management API على المشروع `heodsehjieqfdvccelxc`:
> الجداول، الأعمدة، القيود (130)، الفهارس (69)، سياسات RLS (38)، سياسات Storage (7)،
> الحاويات، والدوال (`SECURITY DEFINER`)، بالإضافة إلى **عدد صفوف كل جدول**. وشُغِّلت
> مجموعة اختبارات pgTAP كخط أساس. كل ما يلي موثّق من الواقع لا من الافتراض.
>
> ⚠️ **لم يُعدَّل أي شيء بعد.** لم تُكتب أي migration جديدة، ولم تُغيَّر أي سياسة أو
> بيانات. هذا التقرير خطوة الفحص فقط (القسم 20 من البرومبت).

---

## 1. وصف بنية المشروع الفعلية

```
التطبيق/
├── src/
│   ├── app/                 (App Router — 35 صفحة + 6 تخطيطات)
│   │   ├── layout.tsx        الجذر: RTL، خط IBM Plex Sans Arabic، ToastProvider
│   │   ├── (public)/         الرئيسية, about, announcements
│   │   ├── (auth)/           login, register, forgot-password
│   │   ├── admin/            لوحة الإدارة (15 صفحة) — مربوطة فعلياً بقاعدة البيانات
│   │   ├── student/          مساحة الطالب (9 صفحات) — واجهة حقيقية فوق بيانات وهمية
│   │   └── delegate/         مساحة المندوب (5 صفحات) — واجهة حقيقية فوق بيانات وهمية
│   ├── components/          مكتبة المكوّنات: ui, layout, feedback, tables, navigation, providers
│   ├── features/            منطق الميزات: admin, auth, students, delegates,
│   │                        announcements, notifications, shared
│   ├── data/mock/           بيانات تجريبية محلية (12 ملفاً)
│   ├── lib/                 supabase, auth, permissions, validation, data, format, heading, status-labels, audit-labels
│   └── types/               index.ts, database.ts, academic.ts, students.ts, delegates.ts, audit.ts
├── supabase/
│   ├── migrations/          001–012 (مُطبَّقة ومُتحقَّق منها على البيئة السحابية)
│   ├── seed.sql             بيانات التأسيس (مُطبَّقة)
│   ├── config.toml          إعداد CLI (لم يُشغَّل محلياً)
│   ├── _manual_apply/       أدوات التطبيق والاختبار عبر Management API (apply-api.mjs, run-tests.mjs)
│   └── tests/               اختبارات pgTAP 01–06 (113 اختباراً)
├── tests/                   unit/ و integration/ (فارغة — .gitkeep فقط)
├── docs/                    phase-2/, phase-3/, PHASE_03.md, ARCHITECTURE.md, ...
└── package.json
```

**ملاحظات هيكلية:**
- التوجيه يستخدم **مجموعات المسار** `(public)` و`(auth)` التي لا تظهر في الـURL.
- **لا يوجد** `global-error.tsx` ولا `template.tsx`.
- ملفات الحالات الخاصة موجودة في نطاق `admin` فقط: `admin/loading.tsx`،
  `admin/error.tsx`، `admin/not-found.tsx`. لا توجد نظائر لمساحتي الطالب والمندوب
  (موصى بإضافتها في المرحلة الفرعية H — انظر §10).
- المجلد `features/` بصيغة الجمع (نمط مقصود موثّق منذ المرحلة صفر).

---

## 2. التقنيات والإصدارات المكتشفة

| العنصر | القيمة |
| --- | --- |
| Next.js | 16.4.6 (App Router، `cacheComponents: true`) |
| React | 19.3.0 |
| TypeScript | ^5 (صارم) |
| Tailwind CSS | 4.3.3 (`@tailwindcss/turbopack`) |
| ESLint | ^9 (`eslint-config-next` 16.4.6) |
| `@supabase/supabase-js` | ^2.119.0 |
| `@supabase/ssr` | ^0.12.7 |
| lucide-react | ^1.73.0 |
| Node | v24.20.0 (بيئة التطوير) |
| مدير الحزم | npm 11.19.0 |
| قاعدة البيانات | PostgreSQL (Supabase، مشروع `heodsehjieqfdvccelxc`) |

**إعدادات مهمة:**
- `next.config.ts`: `cacheComponents: true` و`partialPrefetching: false` (مقصود —
  يمنع ضجيج `Date.now()` في التطوير؛ موثّق في `docs/phase-3/07-admin-ui.md` §7.5).
- `export const instant = false` مُطبَّق على **18 ملفاً**: التخطيطات الثلاثة
  (`admin`, `student`, `delegate`) + **كل** صفحات الإدارة الخمس عشرة (لأنها تقرأ
  الجلسة/الكوكيز). هذا نمط معتمد يجب الالتزام به في أي صفحة جديدة تقرأ الجلسة.
- متغيرات البيئة (الأسماء فقط، لا أسرار): `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL` (غير صالح),
  `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`. لا أسرار في كود المتصفح.

**الأوامر المتاحة فعلاً (`package.json`):** `dev`, `build`, `start`, `lint`.
**لا يوجد:** سكربت `typecheck` (يُشغَّل `npx tsc --noEmit` يدوياً)، ولا test runner
لمكوّنات الواجهة (pgTAP هو إطار اختبار قاعدة البيانات الموجود).

---

## 3. الجداول الموجودة فعلياً (فحص حي)

**18 جدولاً في `public`، RLS مُفعَّل على جميعها، و38 سياسة، و69 فهرساً، و130 قيداً.**

| الجدول | الصفوف | السياسات | ملاحظات |
| --- | --- | --- | --- |
| `universities` | 1 | 3 | إدراج/تحديث لمدير النظام فقط |
| `colleges` | 1 | 3 | — |
| `departments` | 0 | 3 | اختياري في التصميم |
| `majors` | 1 | 3 | — |
| `levels` | 4 | 3 | — |
| `cohorts` | 4 | 3 | دفعة لكل مستوى |
| `sections` | 0 | 3 | — |
| `academic_years` | 0 | 3 | يوجد قيد `EXCLUDE` لمنع التداخل الزمني |
| `semesters` | 0 | 3 | يوجد قيد `EXCLUDE` لمنع التداخل الزمني |
| `profiles` | 1 | 2 | 1:1 مع `auth.users` |
| `students` | 0 | 2 | 1:1 مع `profiles` |
| `student_enrollments` | 0 | 1 | تاريخي + فهرس فريد جزئي لانتساب سارٍ واحد |
| `roles` | 5 | 1 | — |
| `permissions` | 14 | 1 | — |
| `role_permissions` | 40 | 1 | مصفوفة الدور×الصلاحية |
| `role_assignments` | 1 | 1 | نطاق سباعي اختياري |
| `delegate_assignments` | 0 | 1 | نطاق سباعي اختياري |
| `audit_logs` | 5 | 1 | append-only |

**ما هو غير موجود فعلياً (مؤجل للمرحلة الرابعة — مؤكَّد بالفحص الحي):**
`courses`, `course_offerings`, `schedules`, `lectures`, `announcements`,
`announcement_targets`, `resources`, `exams`, `academic_calendar_events`.
لا يوجد أي أثر مسبق لهذه الجداول — ستُبنى من الصفر في المرحلة الفرعية B.

**أعمدة الجداول الأساسية (من الفحص الحي):**
- `universities(id, name, code, status, created_at, updated_at)`
- `colleges(id, university_id, name, code, status, …)`
- `departments(id, college_id, name, code, status, …)`
- `majors(id, college_id, department_id?, name, code, status, …)`
- `levels(id, major_id, ordinal, name, status, …)`
- `cohorts(id, level_id, name, status, …)`
- `sections(id, cohort_id, code, status, …)`
- `academic_years(id, university_id, label, start_date, end_date, status, …)`
- `semesters(id, academic_year_id, label, start_date, end_date, status, …)`
- `profiles(id, full_name, phone?, status, …)`
- `students(id, student_number?, …)`
- `student_enrollments(id, student_id, major_id, level_id, cohort_id, section_id?, start_date, end_date?, status, reason?, created_by, …)`
- `delegate_assignments(id, profile_id, role_id, university_id, college_id?, department_id?, major_id?, level_id?, cohort_id?, section_id?, start_date, end_date?, status, assigned_by?, modified_by?, …)`
- `role_assignments(id, profile_id, role_id, university_id?, …, status, granted_by?, modified_by?, …)`
- `audit_logs(id, actor_profile_id?, action, entity_type, entity_id?, occurred_at, old_values?, new_values?, university_id?)`

**قيم الحالات (CHECK) المعتمدة:**
- `universities/colleges/departments/majors/levels/sections`: `active | inactive | archived`
- `cohorts`: `active | closed | archived`
- `academic_years/semesters`: `planned | open | closed | archived`
- `role_assignments/delegate_assignments`: `active | ended | revoked | archived`
- `student_enrollments`: `active | ended | transferred | graduated | withdrawn`
- `profiles`: `active | pending | suspended | disabled`

---

## 4. العلاقات التي تم التحقق منها (فحص حي)

- **السلسلة الأكاديمية:**
  `universities → colleges → departments? → majors → levels → cohorts → sections`.
- **مفاتيح مركّبة للعزل:** قيود `UNIQUE (id, <parent_id>)` على كل مستوى تُمكّن
  مفاتيح أجنبية مركّبة تربط الابن بالأب في نفس الفرع:
  `colleges(id, university_id)`, `departments(id, college_id)`,
  `majors(id, college_id)`, `levels(id, major_id)`, `cohorts(id, level_id)`,
  `sections(id, cohort_id)`.
- **منع الربط الخاطئ:** `majors_department_same_college_fk` يمنع ربط تخصص بقسم من
  كلية أخرى.
- **الهوية:** `profiles.id → auth.users(id)` (1:1، `ON DELETE CASCADE`)،
  `students.id → profiles(id)` (1:1).
- **النطاق السباعي:** `role_assignments` و`delegate_assignments` يحملان
  `university_id, college_id?, department_id?, major_id?, level_id?, cohort_id?, section_id?`
  مع قيد `*_scope_chain_chk` يفرض تسلسل النطاق (لا يمكن وجود مستوى دون تخصص… إلخ)،
  وقيود أجنبية مركّبة لكل حلقة في السلسلة.
- **`student_enrollments`:** تاريخي (`start_date`/`end_date`) مع فهرس فريد جزئي
  `student_enrollments_one_active` يضمن **انتساباً سارياً واحداً فقط** لكل طالب.
- **`student_enrollments` ↔ السلسلة:** قيود مركّبة
  (`level_id, major_id`)، (`cohort_id, level_id`)، (`section_id, cohort_id`) تضمن
  أن الانتساب متسق مع السلسلة الأكاديمية.

**خلاصة:** البنية الحالية **متينة ومتعددة الجامعات** (multi-tenant) بقيود مركّبة
تفرض سلامة العلاقات. المرحلة الرابعة يجب أن تبني عليها بنفس النمط (مفاتيح مركّبة
+ نطاق صريح + RLS علائقي) دون تكرار أو تعارض.

---

## 5. سياسات RLS الحالية (فحص حي — 38 سياسة)

**القاعدة العامة:** لا سياسة `DELETE` في أي جدول (أرشفة منطقية فقط). الكتابة على
الجداول الحساسة (`role_assignments`, `delegate_assignments`, `student_enrollments`)
**عبر RPC فقط** (`SECURITY DEFINER`). كل السياسات مُناطة بدور `authenticated`.

**دوال مساعدة أساسية (كلها `SECURITY DEFINER`):**
`is_system_admin()`, `has_permission(key)`, `can_access_university/college/major/level/cohort/academic_year/semester/student`,
`can_access_scope(5 أبعاد)`, `can_view_delegate_profile(profile_id)`.

**أنماط السياسات:**
- **قراءة أكاديمية:** `is_system_admin() OR can_access_<entity>(...)`.
- **كتابة أكاديمية:** `has_permission('academic.create'|'academic.update') AND can_access_<parent>(...)`.
- **`profiles`:** قراءة `(id = auth.uid()) OR is_system_admin() OR can_access_student(id) OR can_view_delegate_profile(id)`؛ تحديث ذاتي أو مدير نظام.
- **`students`:** قراءة الذات/مدير النظام/نطاق الطالب؛ تحديث `has_permission('students.update') AND can_access_student(id)`.
- **`student_enrollments`:** قراءة `can_access_student(student_id)` فقط (لا كتابة مباشرة).
- **`audit_logs`:** قراءة `is_system_admin() OR (has_permission('audit.read') AND university_id IS NOT NULL AND can_access_university(university_id))`؛ **لا إدراج/تحديث/حذف** لـ`authenticated`.
- **الكتالوج** (`roles`, `permissions`, `role_permissions`): قراءة عامة `true` (كتالوج مرآة).

**Storage (حاويتان خاصتان `public=false`):** `avatars`, `academic-files`؛ 7 سياسات
مُتحقَّق منها (`avatars_*_own`, `academic_files_*_scoped`). ملفات academic-files
مربوطة بمسار يتضمّن `university_id` عبر دالة `storage_university_id(name)`.

> **نقطة حرجة للمرحلة الرابعة:** كل دالة جديدة تُنشأ عبر Supabase تحصل افتراضياً على
> `EXECUTE` لـ`anon` و`authenticated`. لذلك يجب **دائماً**:
> `revoke all ... from public, anon, authenticated` ثم منح `authenticated` فقط
> عند الحاجة، مع التحقق عبر `aclexplode`/`proacl`. ودوال RLS المساعدة يجب أن تبقى
> قابلة للتنفيذ من `authenticated`.

---

## 6. الصلاحيات وآلية تكليف المندوب

**الأدوار (5):** `system_admin`, `university_admin`, `college_admin`, `delegate`, `student`.
**الصلاحيات الذرّية (14):** `academic.read/create/update/archive`, `students.read/create/update`,
`students.enrollment.manage`, `delegates.read/assign/revoke`, `roles.read/manage`, `audit.read`.

**مصفوفة الدور×الصلاحية (من `seed.sql`، مُتحقَّق منها = 40 صفاً):**
- `system_admin`: كل الصلاحيات.
- `university_admin`: كل شيء عدا `roles.manage`.
- `college_admin`: `academic.read/create/update`, `students.read/update`,
  `students.enrollment.manage`, `delegates.read/assign`, `roles.read`
  (بلا أرشفة، بلا `students.create`، بلا `delegates.revoke`).
- `delegate`: `academic.read`, `students.read` (قراءة فقط).
- `student`: `academic.read`, `students.read`.

**آلية تكليف المندوب:**
- `delegate_assignments` = التكليف الفعلي (النطاق السباعي + `start_date/end_date/status`).
- الدوال: `assign_delegate(p_email, …scope…)` (تُنشئ/تربط حساباً قائماً بالبريد)،
  `update_delegate`, `set_delegate_status`.
- **النطاق يُفحص عبر `can_access_scope(university, college, major, level, cohort)`**
  (5 أبعاد — `section`/`department` غير مُدرجين في توقيع الدالة الحالية).
- **لا صلاحية شاملة بمجرد امتلاك دور `delegate`** — هذا مبدأ مُطبَّق فعلاً ومطابق
  لمتطلب القسم 7.1.

**الكتالوج المرآة في الكود:** `src/lib/permissions/catalog.ts` (نفس المفاتيح
والمصفوفة) + `check.ts` (فحوصات نقية) + `types.ts` (`ViewerContext`, `ScopeRef`).

> **فجوة موثّقة سابقاً:** صلاحية `academic.create` (الممنوحة لـ`university_admin`
> و`college_admin`) هي التي تتحكم في إنشاء المقررات/الإعلانات… إلخ. المرحلة الرابعة
> ستُعيد استخدام هذه الصلاحيات قدر الإمكان، وأي صلاحية جديدة (مثل `library.manage`
> أو `announcements.publish`) ستُوثَّق وتُنفَّذ بأقل امتياز وفق القسم 7.4.

---

## 7. مسارات الواجهات الموجودة

**35 صفحة + 6 تخطيطات.** (المصدر: فحص كامل لـ`src/app`.)

| المجال | المسارات | مصدر البيانات |
| --- | --- | --- |
| عام | `/`, `/about`, `/announcements` | وهمي (mock) |
| مصادقة | `/login`, `/register`, `/forgot-password` | مصادقة حقيقية (Server Actions) |
| **طالب** | `/student`, `/student/schedule`, `/student/courses`, `/student/library`, `/student/announcements`, `/student/exams`, `/student/calendar`, `/student/notifications`, `/student/profile` | **وهمي 100%** (تخطيط بجلسة حقيقية) |
| **مندوب** | `/delegate`, `/delegate/schedules`, `/delegate/announcements`, `/delegate/resources`, `/delegate/exams` | **وهمي 100%** (تخطيط بجلسة حقيقية؛ CRUD محلي عبر `CrudManager`) |
| **إدارة** | `/admin`, `/admin/universities`, `colleges`, `departments`, `majors`, `levels`, `cohorts`, `sections`, `academic-years`, `semesters`, `students`, `students/[id]`, `delegates`, `roles`, `audit-logs` | **قاعدة بيانات حقيقية** |

**الحالة الفعلية للربط:**
- **الإدارة:** كل الصفحات مربوطة عبر `src/lib/data/*` (قراءة) و`src/features/admin/*-actions.ts`
  (كتابة عبر RPC). `src/features/shared/academic-manager.tsx` هو مدير CRUD متصل بقاعدة البيانات.
- **الطالب/المندوب:** الواجهات مبنية بالكامل على `src/data/mock/*`؛ مديرو المندوب
  الأربعة يستخدمون `CrudManager` (`src/features/shared/crud-manager.tsx`) وهو
  **CRUD في الذاكرة فقط** (تُفقد التعديلات عند إعادة التحميل، بلا استدعاءات خادم).
- **خرائط التسميات الوهمية تتسرّب** إلى مكوّنات مشتركة (`announcement-card`,
  `exam-card`, `resource-card`) وواجهات الطالب/المندوب — إزالة `src/data/mock` لاحقاً
  ستلمس هذه المكوّنات أيضاً.

**مسارات المرحلة الرابعة المطلوبة:** موجودة **هيكلياً** لمساحة الطالب (`/student/*`)
ولمساحة المندوب (`/delegate/*`)، لكنها تحتاج **ربطاً حقيقياً**. لا مسار
`/student/lectures` بعد (المطلوب في القسم 8 مقترح لا إلزامي).

---

## 8. الاختبارات المتاحة ونتائج تشغيلها قبل التعديل

| الاختبار | الأمر | النتيجة (خط الأساس 2026-11-18) |
| --- | --- | --- |
| pgTAP — سلامة المخطط | `node supabase/_manual_apply/run-tests.mjs` (عبر Management API) | ✅ **113/113 ناجح، 0 فاشل** |
| ↳ `01_schema_integrity_test.sql` | — | 40/40 |
| ↳ `02_auth_and_profile_test.sql` | — | 7/7 |
| ↳ `03_enrollment_history_test.sql` | — | 10/10 |
| ↳ `04_permissions_rls_test.sql` | — | 21/21 |
| ↳ `05_storage_test.sql` | — | 10/10 |
| ↳ `06_audit_log_test.sql` | — | 25/25 |
| TypeScript | `npx tsc --noEmit` | ✅ ناجح (آخر تشغيل: المرحلة الثالثة) |
| ESLint | `npm run lint` | ✅ ناجح (آخر تشغيل: المرحلة الثالثة) |
| Build | `npm run build` | ✅ ناجح — 37 مساراً (آخر تشغيل: المرحلة الثالثة) |
| Unit / Integration / E2E | — | ❌ **غير موجودة** (`tests/unit`, `tests/integration` فارغتان) |

> **ملاحظة:** `tsc`/`lint`/`build` أُعيد تشغيلها في المرحلة الثالثة على هذا الكود
> ذاته؛ ستُعاد كخط أساس قبل أول تغيير في المرحلة الفرعية C.

---

## 9. النواقص والتعارضات والمخاطر

| # | النوع | الوصف | الأثر |
| --- | --- | --- | --- |
| 1 | **ناقص (نطاق المرحلة)** | لا وجود لأي جدول من جداول المرحلة الرابعة التسعة (مقررات، طرح، جداول، محاضرات، إعلانات، استهداف، موارد، اختبارات، تقويم) | جوهر المرحلة الفرعية B |
| 2 | **ناقص** | مساحتا الطالب والمندوب **بيانات وهمية بالكامل**، و`CrudManager` بلا حفظ | جوهر المرحلتين الفرعيتين C→H |
| 3 | تعارض طفيف | خرائط التسميات الوهمية داخل مكوّنات مشتركة (`announcement-card`, `exam-card`, `resource-card`) | يجب فصل التسميات عن البيانات الوهمية عند الربط |
| 4 | ناقص | لا `loading.tsx`/`error.tsx`/`not-found.tsx` لمساحتي الطالب والمندوب | تجربة استخدام (المرحلة الفرعية H) |
| 5 | خطر أمني مُكتشَف سابقاً | `set_student_enrollment` يمنح `EXECUTE` لـ`anon`/`public` (آمن حالياً لفحص `has_permission` داخلياً) | يُصلَح بأقل امتياز عند لمس المجال |
| 6 | خطر أمني متبقٍّ | مستخدم `authenticated` يستطيع إضافة صفوف تدقيق باسمه ضمن نطاقه عبر `write_audit_log` | إصلاح طويل الأمد: كتابة التدقيق من `SECURITY DEFINER` فقط (مؤجل موثّق) |
| 7 | حالة مفتوحة | سياسة `colleges_update` تمنع مدير نطاق كلية من تعديل كليته (تشترط `can_access_university`) | أثر كامن؛ يُعالج عند لمس نطاق الكلية |
| 8 | عرف تقني | Supabase يمنح `anon`/`authenticated` تنفيذ كل دالة جديدة افتراضياً | يجب revoke صريح لكل دالة جديدة |
| 9 | بيانات | لا سنوات/فصول أكاديمية، ولا طلاب، ولا مندوبين، ولا أقسام/شعب في القاعدة | اختبار السيناريوهات يتطلّب بيانات اختبار مؤقتة (تُحذف بعد الاختبار، لا تُشحن للإنتاج) |
| 10 | عملية | المستودع ليس Git repository (لا commits، `user.name`/`user.email` فارغان) | لا أثر على التنفيذ؛ يمنع التتبّع عبر Git |

**ملاحظات على المخاطر المحتملة في المرحلة الرابعة (يجب معالجتها في B):**
- **RLS recursion:** الاستعلامات العلائقية بين المقررات/الطرح/الجداول والإعلانات
  المستهدفة قد تُنشئ recursion؛ ستُستخدم دوال `SECURITY DEFINER` مضبوطة
  (`search_path=''`) أو مسارات نطاق مباشرة.
- **الملفات الخاصة:** لا يجوز جعل `academic-files` عاماً؛ التنزيل عبر signed URLs
  قصيرة العمر بعد فحص الصلاحية.
- **تزوير الجمهور/النطاق:** لا تُقبل قيم `university_id`/`level_id`/… من العميل دون
  تحقق خادمي وقيد قاعدة بيانات.
- **ازدواجية الحقيقة:** أحداث التقويم يجب ألا تُكرّر بيانات الاختبارات يدوياً
  (القسم 6.6) — تُعرض الاختبارات من مصدرها.

---

## 10. ما يمكن إعادة استخدامه وما يحتاج إلى تطوير

### قابل لإعادة الاستخدام كما هو
- **مكتبة المكوّنات** الكاملة: `DataTable<T>` (متجاوب)، `Modal`/`ConfirmDialog`/`Drawer`،
  `Alert`، `useToast`/`ToastProvider`، `EmptyState`/`ErrorState`/`LoadingState`/`Skeleton`,
  `Pagination`، `Tabs`، `PageHeader`، `Breadcrumbs`، `DashboardLayout`/`Sidebar`/`Topbar`.
- **حقول الإدخال:** `Input`/`PasswordInput`/`Textarea`/`SearchInput`/`Select`/`Checkbox`/`FormField`.
- **البطاقات:** `Card`, `DataCard`, `StatCard`, والبطاقات المجالية (`CourseCard`, `AnnouncementCard`, `ExamCard`, `ResourceCard`).
- **طبقة القراءة الخادمية:** نمط `src/lib/data/*` (`getAcademicClient`, `load*Snapshot`, mappers).
- **نمط Server Actions:** `src/features/admin/academic-actions.ts` + `academic-manager.tsx`
  (بحث/فرز/ترقيم/أرشفة + تحقق Zod + `writeAuditLog`).
- **التحقق:** `src/lib/validation/*` (`result.ts` + `academic.ts` + `people.ts` + `access.ts`).
- **المصادقة/الجلسة:** `src/lib/auth/session.ts` + `getViewerContext()` + `canAccessArea`.
- **الصلاحيات:** `src/lib/permissions/*` (catalog + check) + دوال القاعدة.
- **الأنواع:** `src/types/database.ts` (مولّد)، `src/types/*`.
- **الترحيلات 001–012** ودوال الأمان والـRLS الحالية.
- **أدوات التطبيق/الاختبار** `supabase/_manual_apply/{apply-api.mjs, run-tests.mjs}`.

### يحتاج تطويراً في المرحلة الرابعة
- **9 جداول جديدة** + دوال + سياسات RLS + سياسات Storage (المرحلة الفرعية B).
- **صلاحيات جديدة** (بأقل امتياز) لأفعال المقررات/الإعلانات/المكتبة/الاختبارات/التقويم.
- **طبقة قراءة خادمية جديدة:** `src/lib/data/courses.ts`, `schedules.ts`,
  `announcements.ts`, `resources.ts`, `exams.ts`, `calendar.ts`.
- **Server Actions جديدة** بتحقق Zod وفحص نطاق خادمي: `src/features/{courses,schedules,lectures,announcements,resources,exams,academic-calendar}/`.
- **ربط مساحتي الطالب والمندوب** بالبيانات الحقيقية واستبدال `src/data/mock` تدريجياً
  (مع فصل خرائط التسميات عن البيانات الوهمية).
- **إدارة المقررات/الطرح/الجداول/الإعلانات/المكتبة/الاختبارات/التقويم في لوحة الإدارة**
  (أو ضمن نطاق المندوب) — ستُبنى على نمط `academic-manager`.
- **حالات `loading/error/not-found`** لمساحتي الطالب والمندوب.
- **رفع/تنزيل آمن للملفات** عبر Storage مع signed URLs.
- **اختبارات pgTAP جديدة** لـRLS والعزل والاستهداف، وإعادة تشغيل المجموعة الكاملة.

---

## 11. خطة التنفيذ المقترحة (مطابقة للترتيب الإلزامي — القسم 16)

| المرحلة الفرعية | المحتوى | تعتمد على | مخرج موثّق |
| --- | --- | --- | --- |
| **A — اكتشاف وتحليل** (الحالية) | فحص المستودع + القاعدة الحية + خط أساس الاختبارات | — | `00-repository-audit.md` (هذا الملف) |
| **B — تصميم البيانات والأمان** | ERD محدّث، جداول/قيود/فهارس جديدة، صلاحيات، RLS + Storage، migrations additive (013+) | A | `01-scope-and-requirements.md`, `02-data-model-and-erd.md`, `03-security-and-rls.md` |
| **C — المقررات والطرح** | `courses`, `course_offerings` + CRUD + اختبارات | B | `04-api-contracts.md` |
| **D — الجداول والمحاضرات** | `schedules`/`lectures`، عرض يومي/أسبوعي، كشف التعارض | C | — |
| **E — الإعلانات** | `announcements`, `announcement_targets`، نشر/أرشفة/استهداف | C | — |
| **F — المكتبة** | `resources` + Storage رفع/تنزيل محمي | C | — |
| **G — الاختبارات والتقويم** | `exams`, `academic_calendar_events` | C | — |
| **H — الواجهات والتكامل** | استكمال لوحتي الطالب والمندوب بربط حقيقي + حالات + RTL/تجاوب | C→G | `05-student-and-delegate-ui.md` |
| **I — الاختبار والتسليم** | كل الاختبارات + مراجعة RLS/Storage/أداء + توثيق | الكل | `06-test-plan-and-results.md`, `07-implementation-report.md` |

**بوابات إلزامية:** لا انتقال بين المراحل الفرعية دون نجاح اختباراتها؛ أي فشل أمني
أو خلل في سلامة البيانات يوقف التقدّم (القسم 19).

---

## 12. الحاجز الحاسم قبل المتابعة

- **تطبيق الترحيلات الجديدة:** ✅ ممكن — الاتصال بقاعدة البيانات الحية متاح عبر
  Management API (نفس البيئة السحابية المعتمدة).
- **خط أساس نظيف:** ✅ **113/113 اختبار pgTAP ناجح** قبل أي تعديل.
- **لا تعديلات مسبقة:** ✅ لم تُكتب أي migration للمرحلة الرابعة ولا تغيّر أي شيء.

**التالي المقترح:** بدء **المرحلة الفرعية B** (تصميم البيانات والأمان) وكتابة وثائق
`01-scope-and-requirements.md` و`02-data-model-and-erd.md` و`03-security-and-rls.md`،
ثم إعداد migration جديد additive (يبدأ من `013_`) — **بعد موافقة المالك على هذا
الفحص والخطة**، والتزاماً بالقسم 20 الذي يمنع أي تعديل على قاعدة البيانات قبل إتمام
الفحص وتقديم النتائج.

### قرارات مطلوبة من المالك (ستُفصَّل في `08-open-questions.md`)
1. اعتماد نموذج الجداول التسعة المقترح (أسماء/علاقات) قبل كتابة migration.
2. صلاحيات المندوب الجديدة: هل تُمنح للمندوب **إنشاء/تعديل** المحتوى ضمن نطاقه
   (كتابة فعلية)، أم تبقى **قراءة فقط** كما هي الآن؟ (يتعارض مع متطلبات §6/§9 التي
   تطلب من المندوب إدارة المحتوى — يحتاج قراراً صريحاً).
3. هل تُنشأ بيانات اختبار مؤقتة (سنة/فصل/طلاب/مندوبون) لاختبار RLS ثم تُحذف؟
4. اعتماد قيم نوع/تصنيف المحتوى (محاضرة/ملخص/مرجع/كتاب/واجب/نموذج).
