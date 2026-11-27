# المرحلة الرابعة — الأمان وسياسات RLS (المرحلة الفرعية B)

> **التاريخ:** 2026-11-18 · **المرجع:** القسمان 7 و11 من برومبت المرحلة الرابعة.
> **الترحيلات:** `013`–`020` (أُضيف `019` تحصين النطاق ضد دور الطالب، و`020` تصحيح فحص الحاويات).
> **المبدأ الحاكم:** أقل صلاحية؛ لا كتابة مباشرة على جداول النطاق؛ التحقق الخادمي في كل عملية؛
> لا ثقة بأي `university_id`/`role`/نطاق قادم من العميل.

## 1. مصفوفة الصلاحيات (تُطبَّق في `013`)

| الصلاحية | system_admin | university_admin | college_admin | delegate | student |
| --- | :-: | :-: | :-: | :-: | :-: |
| `courses.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `courses.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `schedules.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `schedules.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `announcements.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `announcements.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `announcements.publish` | ✅ | ✅ | ✅ | ✅ | — |
| `library.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `library.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `exams.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `exams.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `calendar.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `calendar.manage` | ✅ | ✅ | ✅ | ✅ | — |
| `calendar.publish` | ✅ | ✅ | ✅ | ✅ | — |

> صلاحيات القراءة مخصّصة لبوابات الواجهة (إظهار/إخفاء)، أما RLS للقراءة فيعتمد على **النطاق
> العلائقي** (كالمرحلة الثانية)، فلا تُستخدم صلاحية قراءة للحجب في القاعدة.
> المندوب يحصل على `*.manage`/`*.publish` لكن RLS يقيّده بتكليف سارٍ ونطاق.

## 2. دوال مساعدة جديدة (كلها `SECURITY DEFINER`, `search_path=''`)

| الدالة | الغرض |
| --- | --- |
| `student_matches_scope(univ, college, major, level, cohort, section)` | هل يطابق انتساب الطالب النشط النطاق المطلوب؟ (للاستهداف وقراءة الطالب) |
| `is_in_university(univ)` | هل ينتمي المستخدم (طالب/مندوب/إداري) لهذه الجامعة؟ |
| `scope_covers(univ, college, dept, major, level, cohort, section)` | هل يغطّي تكليف المستخدم النطاق (اتجاه «التكليف يغطي المورد») |
| `scope_intersects(univ, college, dept, major, level, cohort, section)` | هل يتقاطع تكليف المستخدم مع النطاق (اتجاه القراءة/المشاركة) |
| `course_visible(course)` | قراءة مقرر: إداري بنطاقه أو طالب مرتبط به |
| `offering_in_scope(offering)` / `offering_matches_student(offering)` | نطاق الطرح للإداري/الطالب |
| `can_view_announcement(announcement)` | ظهور الإعلان (منشور + نافذة + جمهور/استهداف) |
| `resource_in_scope(resource)` / `resource_matches_student(resource)` | نطاق المورد |
| `can_view_calendar_event(event)` | ظهور حدث التقويم |

**ملاحظة على `scope_covers` مقابل `can_access_scope`:** الدالة القديمة `can_access_scope` تفترض
اتجاهاً مختلطاً (الكلية تغطي، التخصص يطابق)؛ لذلك نضيف `scope_covers` باتجاه واضح: أي بُعد تكليف
قيمته `null` يغطي كل القيم، وإلا يجب أن يساوي بُعد المورد. يُستخدم للكتابة وللاطّلاع الإداري.

**تحصين (`019`):** `scope_covers` و`scope_intersects` تتجاهلان تكليف دور `student` (لأن التطبيق
يميّز مساحة الطالب عبر تكليف دور `student`)، وإلا لمنح تكليف طالب بجامعة قراءة كل محتوى الجامعة.
قراءة الطالب تعتمد حصراً على `student_matches_scope`/`offering_matches_student`. أما `is_in_university`
فتبقى تشمل الطلاب (العضوية بالجامعة عبر الانتساب) وهي المستوى المقصود للإعلانات الجامعية والتخزين.

## 3. سياسات RLS لكل جدول

### 3.1 `courses`
- **select:** `course_visible(id)`.
- **insert/update:** `has_permission('courses.manage') and can_access_scope(university_id, college_id)`.
- **لا DELETE** (أرشفة).

### 3.2 `course_major_levels`
- **select:** `course_visible(course_id)`.
- **insert/update/delete:** `has_permission('courses.manage') and exists (courses c: c.id=course_id and can_access_scope(c.university_id, c.college_id))`.

### 3.3 `course_offerings`
- **select:** `offering_in_scope(id) or offering_matches_student(id)`.
- **insert/update:** `has_permission('courses.manage') and scope_covers(university_id, college_id, major_id, level_id, cohort_id)`.
- **لا DELETE**.

### 3.4 `schedules`
- **select:** `offering_in_scope(offering_id) or offering_matches_student(offering_id)`.
- **insert/update:** `has_permission('schedules.manage') and offering_in_scope(offering_id)`.
- **لا DELETE** (إلغاء/أرشفة). **trigger** يمنع التعارض.

### 3.5 `lectures`
- **select:** كما الجداول.
- **insert/update:** `has_permission('schedules.manage') and offering_in_scope(offering_id)`.

### 3.6 `announcements`
- **select:** `can_view_announcement(id) or announcement_manageable(id)`.
- **insert/update:** `has_permission('announcements.manage') and`:
  - إعلان جامعي: `scope_covers(university_id)` (يجب أن يغطّي المنشئ الجامعة كاملة).
  - إعلان موجّه: `scope_intersects(university_id)` على الحاوية (تكفي المشاركة في الجامعة)،
    ويبقى التقييد الدقيق على **صفوف الاستهداف** عبر `announcement_target_in_scope` (`scope_covers`).
- **trigger `announcements_guard`:** الانتقال إلى `published` يتطلب `announcements.publish` ويضبط `published_at`.
- **لا DELETE**.
- **تصحيح (`020`):** كان الشرط `can_access_scope(university_id)` يفشل لتكليف على مستوى كلية
  (لأن `college_id` غير فارغ)، فيمنع مسؤول الكلية/المندوب من إنشاء إعلان موجّه في نطاقه.

### 3.7 `announcement_targets`
- **select:** `can_view_announcement(announcement_id) or announcement_manageable(announcement_id)`.
- **insert/update:** `announcement_target_in_scope(...)` = `has_permission('announcements.manage')`
  + الإعلان موجّه + نفس الجامعة + `scope_covers` على أبعاد صف الاستهداف.
- **delete:** `announcement_manageable(announcement_id)` (صفوف الاستهداف تُحذف مع الإعلان أو تُدار).

### 3.8 `resources`
- **select:** `resource_in_scope(id) or resource_matches_student(id)`.
- **insert/update:** `has_permission('library.manage') and scope_covers(university_id, college_id, major_id, level_id, cohort_id)`.
- **trigger `resources_scope_guard`:** يشتقّ النطاق من الطرح/المقرر عند وجودهما.
- **لا DELETE** (أرشفة).

### 3.9 `exams`
- **select:** `offering_in_scope(offering_id) or offering_matches_student(offering_id)`.
- **insert/update:** `has_permission('exams.manage') and offering_in_scope(offering_id)`.

### 3.10 `academic_calendar_events`
- **select:** `can_view_calendar_event(id) or (has_permission('calendar.manage') and scope_intersects(نطاق الحدث))`.
- **insert/update:** `has_permission('calendar.manage') and scope_covers(university_id, college_id, null, major_id, level_id, cohort_id, null)`
  (مسؤول الكلية ينشئ أحداث كليته/تخصصه، ولا ينشئ حدثاً جامعياً).
- **trigger `calendar_publish_guard`:** النشر يتطلب `calendar.publish`.
- **لا DELETE**.
- **تصحيح (`020`):** كان الشرط `can_access_scope(university_id)` يفشل لتكليف على مستوى كلية،
  فيمنع مسؤول الكلية/المندوب من إنشاء أي حدث تقويم.

## 4. Storage (حاوية `academic-files`)

تُحدَّث السياسات (drop/recreate) في `017` (وتُصحَّح في `020`):
- **select:** `is_in_university(storage_university_id(name))` — يشمل الطلاب لأول مرة.
- **insert/update:** `(has_permission('academic.create') or has_permission('library.manage')) and
  storage_university_id(name) is not null and is_in_university(storage_university_id(name))`.
  (المسار يشفّر الجامعة فقط، فيكفي الانتماء للجامعة مع الصلاحية؛ التقييد الأدق على صف `resources`.)
- **لا DELETE** (أرشفة).
- **تصحيح (`020`):** كان الشرط `can_access_scope(university_id)` يفشل لتكليف على مستوى كلية،
  فيمنع مسؤول الكلية/المندوب من رفع أي ملف.

**التنزيل:** عبر **signed URL قصير العمر** يُولَّد على الخادم بجلسة المستخدم (RLS مطبَّق)، بعد
فحص صلاحية الوصول لصف المورد في `resources`. لا روابط عامة دائمة.

## 5. منع التصعيد والثقة بالعميل

- لا سياسة كتابة مباشرة على `delegate_assignments`/`role_assignments` (كما هي).
- كل أبعاد النطاق تُتحقق في القاعدة (مفاتيح مركّبة + `scope_covers`)، لا يُقبل نطاق من العميل.
- `write_audit_log` تُسجّل العمليات الحساسة (create/update/archive/publish) بهوية `auth.uid()`.
- الدوال الجديدة تُمنع عن `anon`/`public` صراحةً وتُمنح لـ`authenticated` فقط.

## 6. ما سيُثبَت بالاختبارات (`supabase/tests/07+`)

- الطالب لا يرى مقررات/جداول/اختبارات/ملفات خارج انتسابه.
- الطالب لا يستطيع الكتابة على أي جدول محتوى.
- المندوب لا يقرأ/يكتب خارج نطاق تكليفه (عزل مستوى/تخصص/جامعة).
- الإعلان الموجّه لا يظهر لطالب خارج الاستهداف؛ المنشور فقط يظهر.
- مستخدم جامعة أخرى لا يرى بيانات جامعة أخرى.
- Storage: لا تنزيل دون صلاحية؛ الإدراج يتطلب صلاحية.
- منع التعارض في الجداول يعمل.
