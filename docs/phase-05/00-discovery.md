# المرحلة الخامسة — الخطوة A: تقرير الاستكشاف والمطابقة

> **التاريخ:** 2026-11-19 · **النوع:** فحص قراءة فقط (لا كود، لا ترحيل، لا صلاحيات، لا نشر).
> **المرجع:** برومبت المرحلة الخامسة §4.1 و§19 (A). يُقرأ مع
> `docs/phase-04/07-implementation-report.md` و`docs/phase-04/08-open-questions.md`.

---

## 1. ما وُجد فعلياً

### 1.1 المشروع وأدواته

| البند | الحالة المؤكَّدة |
| --- | --- |
| الإطار | Next.js **16.4.6** (App Router، `cacheComponents: true`، `partialPrefetching: false`)، React 19.3، TypeScript 5، Tailwind 4.3 |
| الأوامر | `dev` / `build` / `start` / `lint` فقط (**لا أمر `test`**) |
| الحزم | `@supabase/ssr`، `@supabase/supabase-js`، `lucide-react`، `pg` (أدوات SQL فقط) |
| **غائب** | لا `web-push`، لا `zod`، لا مُشغّل اختبارات JS، لا E2E، لا مكتبة PWA |
|HTTPS | أدوات Supabase عبر Management API في `supabase/_manual_apply/` (`apply-api.mjs`، `run-tests.mjs`، `verify.mjs`) |
| البيئة | `.env.local` يحوي: `NEXT_PUBLIC_SUPABASE_URL`، `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`، `DATABASE_URL`، `SUPABASE_ACCESS_TOKEN`، `SUPABASE_PROJECT_REF` |
| `.env.example` | يحوي اسمين عامين **بقيم فعلية عامة** (رابط المشروع + publishable key)؛ لا أسرار فيه |
| الأدلة | دليل Next.js المرفق `node_modules/next/dist/docs/` (توجيه `AGENTS.md`) رُوجع لكل من Route Handlers وServer Actions و`instant` |

### 1.2 الجلسة والصلاحيات

- `src/lib/supabase/server.ts`: عميل خادم من الكوكيز (المتغيرات العامة فقط)؛
  `src/lib/supabase/client.ts`: عميل متصفح.
- `src/lib/auth/session.ts`: `getCurrentUser` / `getCurrentProfile` / `getViewerContext`
  (الأدوار + تكليفات المندوب السارية). لا دالة `getCurrentUserId` مستقلة.
- `src/lib/permissions/catalog.ts`: **28 مفتاح صلاحية**، **لا مفتاح إشعارات**.
  الأدوار: `system_admin`, `university_admin`, `college_admin`, `delegate`, `student`.
- النمط السائد: Server Actions بـ`"use server")` وكائنات مُنمّطة + فحص جلسة وصلاحية
  مبكر، و**RLS هو الحاسم الأخير**. أمثلة:
  `src/features/announcements/announcement-actions.ts`،
  `src/features/exams-calendar/exams-calendar-actions.ts`،
  `src/features/library/resource-actions.ts`.
- لا طبقة rate limiting ولا عامل خلفي ولا `setInterval` في المشروع.

### 1.3 قاعدة البيانات (28 جدولاً، RLS على الجميع، 70 سياسة)

- **لا توجد أي جداول إشعارات**: لا `notifications` ولا `notification_targets` ولا
  `notification_recipients` ولا `notification_preferences` ولا `push_subscriptions`
  ولا outbox/deliveries ولا notification_events. لا يوجد ملف pgTAP للإشعارات.
- **لا يوجد Realtime publication مضبوط ولا `replica identity`** في الترحيلات؛
  `supabase/config.toml` يذكر `[realtime] enabled = true` محلياً فقط (لم يُشغَّل CLI).
- الدوال الأمنية القابلة لإعادة الاستخدام (كلها `security definer`، `search_path = ''`,
  ممنوحة لـ`authenticated` فقط بعد `revoke` صريح):
  `has_permission`, `is_system_admin`, `scope_covers` (كتابة)،
  `scope_intersects` (قراءة)، `is_in_university`, `student_matches_scope`,
  `can_access_scope`، `write_audit_log` (مقيدة لاحقاً في `012`)،
  `read_audit_logs` (نطاقية، تتطلب `audit.read`).
- **الانتساب:** `students` 1:1 مع `profiles`؛ `student_enrollments` تاريخي، سجل
  واحد سارٍ لكل طالب (`status = 'active'` و`end_date is null`)، مع
  `major_id / level_id / cohort_id / section_id` وسلسلة FK مركّبة تمنع الخلط.
- الحاويات الخاصة: `academic-files` (50 م.ب، بلا delete) و`avatars` (2 م.ب).
- `audit_logs` سجل append-only بـ`university_id` و`entity_type/id` و`action`؛ كُتب
  التدقيق حالياً من الإجراءات عبر `write_audit_log`.

### 1.4 دورة نشر المحتوى الحالية (مفتاح الربط بالإشعارات)

| المصدر | حالة النشر اليوم | ملاحظة للمرحلة 5 |
| --- | --- | --- |
| `announcements` | `draft → published` عبر `publishAnnouncementAction` + حارس `announcements_guard` (يضبط `published_at`) | يوجد جمهور `announcement_targets` بسبعة أبعاد — **يُعاد استخدامه** كاستهداف الإعلان |
| `academic_calendar_events` | `draft → published` عبر `publishCalendarEventAction` + `calendar_publish_guard` | نقطة إدخال آمنة للحدث |
| `exams` | **لا حالة نشر**؛ `scheduled / modified / cancelled / archived` عند الإنشاء/التعديل | التعديل الجوهري = تغيير حقل أو حالة؛ لا `published_at` |
| `schedules` / `lectures` | **لا حالة نشر**؛ `scheduled / modified / cancelled / archived` | الإنشاء مرئي فوراً؛ لا مسودة |
| `resources` | `active` عند الرفع الناجح، ثم `archived` | لا مسودة ولا `published_at` |

> **تعارض موثّق (§4.2):** برومبت المرحلة 5 يفترض «نشر» لكل الأنواع، بينما أربعة
> مصادر ليس لها انتقال نشر صريح. لا تُضاف حالة `published` جديدة لهذه الجداول
> (هذا تغيير مخطط سابق)؛ المعالجة المقترحة: تعريف «حدث منشور» = الإنشاء الناجح
> أو الانتقال إلى `modified` (للجداول/الاختبارات) و`active` (للموارد)، مع توثيق
> السياسة وعدم إرسال إشعار عند الأرشفة/الإلغاء. **يحتاج اعتماد المالك.**

### 1.5 الواجهات الحالية

- مسارات الطالب `/student/*` (لوحة، جدول، مقررات، مكتبة، إعلانات، اختبارات، تقويم،
  إشعارات، ملف شخصي)، والمندوب `/delegate/*`، والإدارة `/admin/*` (20+ صفحة).
- `src/app/student/notifications/page.tsx` **صفحة تنبيه فقط** (Alert + EmptyState،
  بلا بيانات وبلا مكوّن إشعارات).
- `src/features/notifications/notifications-list.tsx` موجود لكنه **يستخدم
  `src/data/mock/notifications.ts`** ويُعلّم القراءة محلياً في `useState` فقط
  («حالة القراءة محلية في هذه الجلسة»). **لا يجوز إعادة استخدامه كما هو** في مساحة
  الطالب؛ إما استبداله بنسخة موصولة بالخادم أو تركه خارج المسارات المحمية.
- `src/components/layout/dashboard-topbar.tsx` يدعم بالفعل `notificationsCount`
  وBadge، لكن **كل التخطيطات الثلاثة لا تمرّر العدّاد**:
  الطالب `/student/notifications`، المندوب `/delegate/announcements`، الإدارة `/admin`.
  أيقونة الجرس ليست مربطة بنظام إشعارات بعد.
- نظام التصميم: `src/components/ui/*` (Button/IconButton/StatusBadge/Avatar/Input)،
  `src/components/feedback/*` (Alert/EmptyState/Toast/Drawer)؛ RTL من الجذر
  `lang="ar" dir="rtl"`؛ مكوّن `useToast` متاح.

### 1.6 PWA / Service Worker / Push

- **لا يوجد** `public/` بمحتوى، ولا manifest، ولا `sw.js`، ولا أي تسجيل
  `serviceWorker.register`، ولا `Notification.requestPermission`، ولا `pushManager`.
- `docs/ARCHITECTURE.md` يسرد PWA كنقطة توسّع **غير منفذة**.
- لا مفاتيح VAPID في `.env.local` أو `.env.example` أو الكود.

---

## 2. ما يمكن إعادة استخدامه

1. عميلا Supabase (خادم/متصفح) + `getViewerContext` + كتالوج الصلاحيات.
2. دوال النطاق الأكاديمي و`student_matches_scope` لحلّ الجمهور (لا اختراع مصدر جمهور).
3. `announcement_targets` كمصدر استهداف للإعلانات (حسب §8.1).
4. حارات النشر الحالية (`announcements_guard`, `calendar_publish_guard`) كنقاط إدخال
   آمنة للحدث (عبر Trigger يُدرج في Outbox فقط — بلا HTTP من Trigger).
5. `write_audit_log` كمرجع لتصميم تسجيل الأحداث (بلا بيانات حساسة).
6. نمط Server Actions + `revalidatePath` + رسائل عربية موحّدة (`AcademicActionResult`).
7. مكوّنات التصميم و`DashboardTopbar` (Badge جاهز).
8. أدوات pgTAP (`run-tests.mjs`) و`verify.mjs` للتحقق بعد الترحيل.

---

## 3. ما يحتاج إضافة (تخطيطي، لم يُنفَّذ)

| الطبقة | المطلوب |
| --- | --- |
| DB | جداول: `notifications`، `notification_targets`، `notification_recipients`، `notification_preferences`، `push_subscriptions`، `notification_outbox` (+ سجل أحداث اختياري)؛ قيود فريدية؛ فهارس؛ RLS؛ دوال `SECURITY DEFINER` مغلقة؛ Realtime publication مع RLS. |
| Server | Audience Resolver، Preferences Resolver، Idempotency، إنشاء المستلمين، Outbox Processor، إدارة الاشتراكات، ربط أحداث المحتوى. |
| Push/Realtime | Service Worker + manifest + تسجيل آمن، VAPID من الخادم فقط، حزمة `web-push`، قناة Realtime خاصة بالمستخدم. |
| UI | مركز الإشعارات (بدل صفحة التنبيه)، إعدادات الإشعارات، عدّاد حقيقي في التخطيطات، سجل إداري مقيد بالصلاحية. |
| اختبارات | pgTAP new file(s) + فحص أنواع/lint/build؛ لا مُشغّل JS حالياً (يُوثَّق). |

---

## 4. المخاطر والتعارضات المسجَّلة

1. **لا مكتبة Push ولا VAPID** — Push لا يمكن التحقق منه فعلياً دون مفاتيح يوفرها
   المالك وبيئة متصفح تدعمه؛ سيبقى الإشعار الداخلي مستقلاً.
2. **لا Realtime مؤكد على السحابة** — `config.toml` محلي؛ يجب التحقق من تفعيل
   Realtime في المشروع السحابي قبل الادعاء بعمله، وإلا يُوثَّق كغير مُتحقَّق منه.
3. **غياب حالة نشر في 4 مصادر** (§1.4) — قرار سياسة مطلوب.
4. **بيانات mock القديمة** في `src/features/notifications` و`src/data/mock/notifications.ts`
   يجب ألا تُستخدم في مسارات الطالب/المندوب/الإدارة؛ لا حذف لها خارج النطاق، بل
   استبعادها ووضع تنبيه صريح إن بقيت.
5. **الترقيم من جهة العميل** (موروث من المرحلة 4 §10): يُنفَّذ للإشعارات **من الخادم**
   (`range`) حتى لا يتكرر الخلل، مع حدّ أقصى للصفحة.
6. **لا مُشغّل JS** — اختبارات الواجهة/المنطق تبقى pgTAP + `tsc`/`lint`/`build`
   ما لم يوافق المالك على إضافة أقل إعداد اختبار (قرار مطلوب).
7. **`SUPABASE_ACCESS_TOKEN` ما زال فعّالاً** — يلزم لأعمال الترحيل، ويُبطل بعدها.
8. **Git** غير مهيأ (المجلد ليس مستودعاً والهوية فارغة): لا commit في هذه المرحلة.

---

## 5. الخلاصة

المرحلة الخامسة قابلة للتنفيذ كإضافات فقط فوق الوضع الحالي: لا حذف ترحيل، لا
تغيير مسار مصادقة/أدوار/انتساب، ولا منح صلاحيات جديدة للمستخدمين. القرارات التي
تحتاج اعتماداً قبل التنفيذ مُدرجة في بيان ما قبل التغيير المُقدَّم للمالك مع هذا
التقرير. **لم يُنفَّذ أي شيء من المرحلة الخامسة بعد.**
