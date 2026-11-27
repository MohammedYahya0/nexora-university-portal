# المرحلة الرابعة — عقود الـAPI (المراحل الفرعية C وD وE وF وG)

> **التاريخ:** 2026-11-19 · **الحالة:** مُنفَّذ (الأنواع والفحص الساكن والبناء نظيفة،
> اختبارات `12` 35/35 و`13` 25/25 و`14` 33/33، والمجموع 416/416).
>
> - **C:** المقررات والربط الأكاديمي والطرح (الأقسام 1–8).
> - **D:** الجداول الأسبوعية والمحاضرات (القسم 9).
> - **E:** الإعلانات والجمهور المستهدف (القسم 10).
> - **F:** المكتبة الإلكترونية (الموارد والملفات والتنزيل المحمي) (القسم 11).
> - **G:** الاختبارات والتقويم الأكاديمي والتقويم الموحّد للطالب (القسم 12).
> **النمط:** إجراءات خادم أمرية (Server Actions) بحمولات كائنات مُنمَّطة — بلا REST.
> **المبدأ الأمني:** لا يُعتمد على الوسيط ولا إخفاء الأزرار. كل إجراء يتحقق بنفسه من
> الجلسة والدور والصلاحية، والتفويض النهائي لـRLS في القاعدة.

## 1. طبقة القراءة (`@/lib/data/courses`)

**خادم فقط.** تعيد ما تسمح به سياسات RLS فقط؛ الجداول الفارغة حالة صحيحة (قد تكون
الصفوف خارج النطاق).

```ts
interface CoursesSnapshot {
  courses: Row<"courses">[];
  links: Row<"course_major_levels">[];
  offerings: Row<"course_offerings">[];
}

loadCoursesSnapshot(client?): Promise<CoursesSnapshot | null>   // null = بيئة غير مهيأة
mapCourses(snapshot, academic): AcademicCourse[]
mapCourseLinks(snapshot, academic): AcademicCourseLink[]
mapCourseOfferings(snapshot, academic): AcademicCourseOffering[]
overviewFromCourses(snapshot): { courses: number; offerings: number }
```

- تُقرأ الجداول الثلاثة مرة واحدة (`Promise.all`)، ثم تُبنى النماذج في الذاكرة مع ربط
  أسماء الآباء من لقطة `AcademicSnapshot` (بلا استعلامات متداخلة).
- الأخطاء تُسجَّل بصيغة عامة (اسم الجدول + رسالة القاعدة) بلا أسرار، وتُعاد الجداول
  الفارغة بدل الانهيار.

## 2. عقود التحقق (`@/lib/validation/courses`)

دوال نقية تُطابق قيود `CHECK`/`FK` في `014` و`021`، وتُعيد قيمة مُطبَّعة أو أخطاء حقول
(`FieldErrors<T>`).

| الدالة | المدخل | القيود الرئيسية |
| --- | --- | --- |
| `validateCourseInput` | `universityId`, `collegeId?`, `code`, `nameAr`, `nameEn?`, `description?`, `creditHours?` (نص) | uuid للجامعة/الكلية؛ `code` 1..20؛ `nameAr` 2..200؛ `nameEn` 2..200؛ الوصف ≤2000؛ الساعات رقم 0..30 أو `null` |
| `validateCourseLinkInput` | `courseId`, `majorId`, `levelId?` | uuids؛ `levelId` اختياري |
| `validateCourseOfferingInput` | `courseId`, `majorId`, `levelId`, `cohortId?`, `sectionId?`, `academicYearId`, `semesterId`, `instructorName?` | uuids للمطلوب؛ `instructorName` 2..150 أو `null` |

`creditHours` يصل من النموذج كنص ويُطبَّع إلى `number | null`.

## 3. الإجراءات العامة (المدير العام للأكاديمية)

`@/features/admin/academic-actions` — ثلاثة إجراءات فقط، تُوجَّه إلى الكيان عبر **قائمة
سماح خادمية** (`ENTITIES`)، فلا يُوثق بمفتاح الكيان القادم من العميل.

```ts
createAcademicRecordAction({ entity, values }): Promise<AcademicActionResult>
updateAcademicRecordAction({ entity, id, values }): Promise<AcademicActionResult>
archiveAcademicRecordAction({ entity, id }): Promise<AcademicActionResult>

type AcademicActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };
```

أُضيف في C: `entity ∈ { "course", "course_offering" }`، مع **تجاوز الصلاحية لكل كيان**
(`EntitySpec.permission`) ليستخدما `courses.manage` بدل صلاحيات `academic.*`.

### 3.1 حمولة `course`

- **إنشاء:** `university_id` (من النموذج، موثّق بالتحقق) + `college_id?` + `code` +
  `name_ar` + `name_en?` + `description?` + `credit_hours?` + `status`.
- **تعديل:** `university_id` **غير قابل للتغيير** (يُشتقّ من السجل الحالي، لا من العميل)؛
  يمكن تغيير `college_id` بشرط اتباعه الجامعة نفسها (`collegeUniversityError`).
- **أرشفة:** `status = 'archived'` فقط.

### 3.2 حمولة `course_offering`

- **إنشاء/تعديل:** `major_id`, `level_id`, `cohort_id?`, `section_id?`, `academic_year_id`,
  `semester_id`, `instructor_name?`, `status`.
  - `course_id` **غير قابل للتغيير عند التعديل** (يُؤخذ من السجل الحالي).
  - `university_id` يُشتقّ من **المقرر**، و`college_id` من **التخصص** — لا يُقبلان من العميل.
  - يتحقق `buildOfferingPayload` من السلسلة الأكاديمية قبل الإرسال (رسائل أوضح):
    المستوى يتبع التخصص، الدفعة تتبع المستوى، الشعبة تتبع الدفعة (وتتطلب دفعة)،
    السنة تتبع جامعة المقرر، والفصل يتبع السنة، والكلية تتبع جامعة المقرر.
- **أرشفة:** `status = 'archived'` (لا سياسة `DELETE`).

## 4. إجراءات ربط المقرر (`@/features/courses/course-actions`)

جدول `course_major_levels` بلا حالة/أرشفة، فله إجراءان مستقلان (إضافة/حذف صريحان).
كلاهما يتطلب `courses.manage`، والتفويض النهائي لـRLS عبر `course_manageable`.

```ts
addCourseLinkAction({ courseId, majorId, levelId? }): Promise<AcademicActionResult>
removeCourseLinkAction({ id }): Promise<AcademicActionResult>
```

- `addCourseLinkAction`: يتحقق أن المستوى (إن وُجد) يتبع التخصص، ثم يُدرج. أخطاء:
  `23505` تكرار، `23503` مرجع خارج النطاق، `42501` غير مصرّح.
- `removeCourseLinkAction`: يقرأ السجل أولاً (للتدقيق وللتحقق من النطاق)، ثم يحذف.
- تُسجَّل العمليتان في `audit_logs` بفعلَي `course.link.add` / `course.link.remove`
  ونوع كيان `course_major_level`، مع `university_id` المُشتقّ من المقرر.

## 5. مصفوفة الصلاحيات (عقد الوصول)

| الإجراء | الصلاحية المطلوبة | قيد RLS الإضافي |
| --- | --- | --- |
| قراءة المقرر/الربط | (RLS) | `course_visible(id)` — إداري بنطاقه أو طالب مطابق لانتسابه |
| إنشاء/تعديل/أرشفة مقرر | `courses.manage` | `scope_covers` على نطاق المقرر |
| إدارة الربط (إضافة/حذف) | `courses.manage` | `course_manageable(course_id)` |
| قراءة الطرح | (RLS) | `offering_in_scope(id) or offering_matches_student(id)` |
| إنشاء/تعديل/أرشفة طرح | `courses.manage` | `scope_covers` على نطاق الطرح (7 أبعاد) |

الأدوار: `system_admin`/`university_admin`/`college_admin`/`delegate` تملك `courses.manage`
(المندوب مقيّد بنطاق تكليفه عبر RLS — قرار المالك د2)؛ `student` يملك `courses.read` فقط.

## 6. ترجمة الأخطاء (`dbError`)

| رمز PostgreSQL | الرسالة العربية |
| --- | --- |
| `23505` | تكرار: السجل/الربط موجود بالفعل |
| `23503` | مرجع غير صالح أو خارج النطاق |
| `42501` | غير مصرّح بتنفيذ العملية على هذا السجل |
| غير ذلك | تعذّر حفظ التغييرات. حاول مرة أخرى |

## 7. إعادة التحقق (Revalidation) وأثر المسارات

| الإجراء | مسارات تُبطَل |
| --- | --- |
| إنشاء/تعديل/أرشفة مقرر | `/admin/courses`, `/admin` |
| إنشاء/تعديل/أرشفة طرح | `/admin/course-offerings`, `/admin` |
| إضافة/حذف ربط | `/admin/courses/[id]`, `/admin/courses` |

## 8. خارج النطاق في C

- واجهات الطالب/المندوب للمقررات (المرحلة الفرعية H).
- الجداول والمحاضرات والاختبارات والإعلانات والمكتبة والتقويم (المراحل الفرعية D–G).
- نقاط REST عامة أو GraphQL: غير موجودة (النمط Server Actions فقط).

## 9. المرحلة الفرعية D — الجداول الأسبوعية والمحاضرات

### 9.1 طبقة القراءة (`@/lib/data/schedules`)

**خادم فقط.** تعيد ما تسمح به سياسات RLS فقط.

```ts
interface SchedulesSnapshot {
  schedules: Row<"schedules">[];
  lectures: Row<"lectures">[];
}

loadSchedulesSnapshot(client?): Promise<SchedulesSnapshot | null>  // null = بيئة غير مهيأة
offeringLabel(offering: AcademicCourseOffering): string
mapSchedules(snapshot, offerings): AcademicSchedule[]
mapLectures(snapshot, offerings): AcademicLecture[]
overviewFromSchedules(snapshot): { schedules: number; lectures: number }
```

- يُقرأ الجدولان مرة واحدة (`Promise.all`)، ثم تُبنى النماذج في الذاكرة مع ربط وصف
  الطرح (واسم الجامعة) من `AcademicCourseOffering` المُشتقّ من لقطة المقررات.
- أخطاء القراءة تُسجَّل بصيغة عامة (اسم الجدول + رسالة القاعدة) بلا أسرار.

### 9.2 عقود التحقق (`@/lib/validation/schedules`)

دوال نقية تُطابق قيود `CHECK`/`FK` في `015`، وتُعيد قيمة مُطبَّعة أو أخطاء حقول.

| الدالة | المدخل | القيود الرئيسية |
| --- | --- | --- |
| `validateScheduleInput` | `offeringId`, `dayOfWeek` (نص `"0".."6"`), `startTime`, `endTime`, `room?`, `sessionType?` | uuid للطرح؛ اليوم 0..6؛ الوقت `HH:MM`؛ `end > start`؛ القاعة 1..100؛ نوع الحصة ضمن `lecture/lab/tutorial/seminar/other` |
| `validateLectureInput` | `offeringId`, `scheduleId?`, `lectureDate`, `startTime?`, `endTime?`, `room?`, `topic?`, `notes?` | uuid للطرح/الحصة؛ تاريخ `YYYY-MM-DD`؛ الوقتان معاً أو لا شيء و`end > start`؛ القاعة 1..100؛ الموضوع 1..200؛ الملاحظات ≤2000 |

يُطبَّع الوقت إلى `HH:MM:SS` (شكل التخزين) لسهولة المقارنة، واليوم إلى `number`.

### 9.3 حمولة `schedule`

- **إنشاء/تعديل:** `day_of_week`, `start_time`, `end_time`, `room?`, `session_type`,
  `status` (المسموح: `scheduled/cancelled/modified/archived`، الافتراضي `scheduled`).
  - `offering_id` **غير قابل للتغيير عند التعديل** (يُؤخذ من السجل الحالي).
  - `university_id` يُشتقّ من **الطرح** عبر `offeringUniversityId` لأجل سجل التدقيق فقط
    (لا يوجد عمود `university_id` في `schedules`) ويُعاد في `BuildResult.universityId`.
- **أرشفة:** `status = 'archived'` (لا سياسة `DELETE`).

### 9.4 حمولة `lecture`

- **إنشاء/تعديل:** `schedule_id?`, `lecture_date`, `start_time?`, `end_time?`, `room?`,
  `topic?`, `notes?`, `status`.
  - `offering_id` **غير قابل للتغيير عند التعديل** (يُؤخذ من السجل الحالي).
  - عند وجود `schedule_id` يتحقق `lectureScheduleError` أن الحصة تتبع **الطرح نفسه**،
    وتفرضه القاعدة كذلك عبر حارس `022` (`lectures_schedule_offering_guard` → `23514`).
  - `university_id` يُشتقّ من الطرح لأجل سجل التدقيق (كما في الحصة).
- **أرشفة:** `status = 'archived'` (لا سياسة `DELETE`).

### 9.5 مصفوفة الصلاحيات (عقد الوصول في D)

| الإجراء | الصلاحية المطلوبة | قيد RLS الإضافي |
| --- | --- | --- |
| قراءة الحصص/المحاضرات | (RLS) | `offering_in_scope(id) or offering_matches_student(id)` |
| إنشاء/تعديل/أرشفة حصة أو محاضرة | `schedules.manage` | `offering_in_scope(offering_id)` |

الأدوار: `system_admin`/`university_admin`/`college_admin`/`delegate` تملك `schedules.manage`
(المندوب مقيّد بنطاق تكليفه عبر RLS — قرار المالك د2)؛ `student` يملك `schedules.read` فقط.

### 9.6 إعادة التحقق (Revalidation) وأثر المسارات في D

| الإجراء | مسارات تُبطَل |
| --- | --- |
| إنشاء/تعديل/أرشفة حصة | `/admin/schedules`, `/admin` |
| إنشاء/تعديل/أرشفة محاضرة | `/admin/lectures`, `/admin` |

### 9.7 ترجمة الأخطاء (إضافة D)

| رمز PostgreSQL | رسالة القاعدة | رسالة الواجهة (`dbError`) |
| --- | --- | --- |
| `23P01` | تعارض في الجدول: نفس القاعة أو نفس مجموعة الحضور في نفس اليوم | تداخل في النطاق الزمني مع سجل آخر |
| `23514` | الحصة المرتبطة لا تنتمي إلى الطرح نفسه (حارس `022`) | قيمة غير مسموح بها وفق قيود قاعدة البيانات |

> ملاحظة: `lectureScheduleError` في طبقة الخادم يعطي رسالة أدق قبل الوصول إلى القاعدة
> («الحصة المختارة لا تتبع الطرح نفسه») عند اختيار حصة من طرح آخر.

### 9.8 خارج النطاق في D

- واجهات الطالب/المندوب للجداول والمحاضرات (المرحلة الفرعية H).
- الاختبارات والإعلانات والمكتبة والتقويم (المراحل الفرعية E–G).

## 10. المرحلة الفرعية E — الإعلانات والجمهور المستهدف

### 10.1 طبقة القراءة (`@/lib/data/announcements`)

**خادم فقط.** تعيد ما تسمح به سياسات RLS فقط؛ الجداول الفارغة حالة صحيحة.

```ts
interface AnnouncementsSnapshot {
  announcements: Row<"announcements">[];
  targets: Row<"announcement_targets">[];
  /** قراءة مقيّدة بـRLS لبناء اسم المنشئ؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

loadAnnouncementsSnapshot(client?): Promise<AnnouncementsSnapshot | null>  // null = بيئة غير مهيأة
mapAnnouncements(snapshot, academic): AcademicAnnouncement[]
mapAnnouncementTargets(snapshot, academic): AcademicAnnouncementTarget[]
overviewFromAnnouncements(snapshot): { total: number; published: number; drafts: number }
```

- تُقرأ الجداول الثلاثة مرة واحدة (`Promise.all`)؛ تُرتَّب الإعلانات `created_at desc`.
- النماذج تُبنى في الذاكرة: `universityName` من `AcademicSnapshot`، و`targetCount` +
  `audienceSummary` محسوبان من صفوف الاستهداف، و`createdByName` من قراءة `profiles`
  (تبقى `null`/"—" عند تعذّر قراءتها بسبب RLS — وهذا سلوك صحيح لا خطأ).
- `AcademicAnnouncementTarget.label` تسمية عربية مركّبة («كلية … — تخصص … — مستوى …»)
  تُبنى من الأسماء المُنزَّلة في الطبقة (لا استعلامات متداخلة).
- أخطاء القراءة تُسجَّل بصيغة عامة (اسم الجدول + رسالة القاعدة) بلا أسرار.

### 10.2 عقود التحقق (`@/lib/validation/announcements`)

دوال نقية تُطابق قيود `CHECK`/`FK` في `016` وقيد `announcement_targets_not_empty_chk`
في `018`، وتُعيد قيمة مُطبَّعة أو أخطاء حقول.

| الدالة | المدخل | القيود الرئيسية |
| --- | --- | --- |
| `validateAnnouncementInput` | `universityId`, `title`, `body`, `priority?`, `audienceScope?`, `startsAt?`, `endsAt?` | uuid للجامعة؛ `title` 2..200؛ `body` 1..10000؛ الأولوية ضمن `low/normal/high/urgent` (افتراضي `normal`)؛ الجمهور ضمن `university/targeted` (افتراضي `university`)؛ التواريخ `YYYY-MM-DD` و`end ≥ start` |
| `validateAnnouncementTargetInput` | `announcementId`, `collegeId?`, `departmentId?`, `majorId?`, `levelId?`, `cohortId?`, `sectionId?` | uuid للإعلان وكل بُعد موجود؛ **بُعد واحد على الأقل أضيق من الجامعة**؛ سلسلة الأبعاد (قسم/تخصص يتطلبان كلية، مستوى يتطلب تخصصاً، دفعة تتطلب مستوى، شعبة تتطلب دفعة) |

- **النافذة الزمنية:** حقول النموذج `date` (`YYYY-MM-DD`) تُطبَّع إلى حدود يوم UTC
  (`00:00:00.000Z` للبداية و`23:59:59.999Z` للنهاية) لأن العمود `timestamptz`.
  القيمة الفارغة تعني «بلا حد» (يظهر فور النشر / يبقى بلا نهاية).

### 10.3 كيان `announcement` (المدير العام)

أُضيف `entity ∈ { "announcement" }` إلى `ENTITIES` مع `EntitySpec.permission = "announcements.manage"`.

- **إنشاء:** `university_id` (من النموذج، موثّق بالتحقق) + `title` + `body` + `priority` +
  `audience_scope` + `starts_at?` + `ends_at?` + `status = 'draft'` دائماً
  + `created_by` **من الجلسة** (`getCurrentUser().id`، لا من العميل).
  - **لماذا `created_by` من الجلسة؟** سياسة `announcement_manageable` تسمح للمنشئ بإدارة
    سجله حتى لو لم يغطِّ نطاقه الجامعة كاملةً، فيرى مسوّدته الموجّهة **قبل** إضافة أي
    جمهور. لا trigger يضبط `created_by` في القاعدة، فيُضبط هنا صراحةً.
- **تعديل:** `university_id` **غير قابل للتغيير** (`parentKeys=["universityId"]`؛ يُشتقّ
  من السجل الحالي)، و**الحالة لا تُعدَّل من النموذج** (النشر/الأرشفة إجراءان صريحان).
- **أرشفة:** تُعاد استخدام `archiveAcademicRecordAction` (`status = 'archived'`،
  بصلاحية `announcements.manage`؛ لا سياسة `DELETE`).

### 10.4 إجراءات الإعلان المستقلة (`@/features/announcements/announcement-actions`)

النشر انتقال حالة بصلاحية مختلفة، وجدول الاستهداف بلا حالة/أرشفة، فلهما إجراءات مستقلة.

```ts
publishAnnouncementAction({ id }): Promise<AcademicActionResult>
addAnnouncementTargetAction({ announcementId, collegeId?, departmentId?, majorId?,
                              levelId?, cohortId?, sectionId? }): Promise<AcademicActionResult>
removeAnnouncementTargetAction({ id }): Promise<AcademicActionResult>
```

- `publishAnnouncementAction`:
  - يتطلب `announcements.publish` (و`announcements.manage` عبر RLS للتحديث، وحارس
    `announcements_guard` يفرض `announcements.publish` على الانتقال إلى `published`
    ويضبط `published_at := coalesce(published_at, now())`).
  - يرفض: إعلاناً منشوراً/مؤرشفاً، و**إعلاناً موجّهاً بلا جمهور محدد** (قيد طبقة
    التطبيق — انظر `08-open-questions.md`).
- `addAnnouncementTargetAction`:
  - يتطلب `announcements.manage`؛ الجامعة **تُشتقّ من الإعلان** (لا من العميل).
  - يرفض: إعلاناً غير موجّه (النطاق `university`)، وإعلاناً مؤرشفاً.
  - التفويض النهائي لـRLS عبر `announcement_target_in_scope` (يتطلب `audience_scope='targeted'`
    ومطابقة الجامعة و`scope_covers` على الأبعاد).
- `removeAnnouncementTargetAction`:
  - يتطلب `announcements.manage`؛ يقرأ الصف أولاً (للتدقيق والتحقق من النطاق) ثم يحذف.
  - يرفض حذف **آخر** جمهور لإعلان **منشور** موجّه (قيد طبقة التطبيق).
- تُسجَّل العمليات في `audit_logs` بأفعال `announcement.publish` /
  `announcement.target.add` / `announcement.target.remove` وأنواع كيان `announcement` /
  `announcement_target`، مع `university_id` المُشتقّ من الإعلان.

### 10.5 مصفوفة الصلاحيات (عقد الوصول في E)

| الإجراء | الصلاحية المطلوبة | قيد RLS الإضافي |
| --- | --- | --- |
| قراءة الإعلان | (RLS) | `can_view_announcement(id) or announcement_manageable(id)` |
| إنشاء/تعديل/أرشفة إعلان | `announcements.manage` | إعلان جامعي عام: `scope_covers(university, …)`؛ موجّه: `scope_intersects(university, …)` على الحاوية + `created_by = uid` أو `scope_covers` |
| نشر إعلان | `announcements.publish` (+ `announcements.manage` للتحديث) | حارس `announcements_guard` |
| إضافة جمهور مستهدف | `announcements.manage` | `announcement_target_in_scope(...)` (نطاق موجّه + مطابقة جامعة + `scope_covers`) |
| حذف جمهور مستهدف | `announcements.manage` | `announcement_manageable(announcement_id)` |

الأدوار: `system_admin`/`university_admin`/`college_admin`/`delegate` تملك
`announcements.manage` و`announcements.publish` (المندوب مقيّد بنطاق تكليفه عبر RLS —
قرار المالك د2)؛ `student` يملك `announcements.read` فقط.

### 10.6 إعادة التحقق (Revalidation) وأثر المسارات في E

| الإجراء | مسارات تُبطَل |
| --- | --- |
| إنشاء/تعديل/أرشفة إعلان (عام) | `/admin/announcements`, `/admin` |
| نشر إعلان / إضافة-حذف جمهور | `/admin/announcements`, `/admin/announcements/[id]`, `/admin` |

### 10.7 ترجمة الأخطاء (إضافة E)

| رمز PostgreSQL | الرسالة العربية (`dbError`) |
| --- | --- |
| `23505` | هذا الجمهور مستهدف بالفعل (تكرار) |
| `23503` | مرجع غير صالح: تأكّد من وجود العنصر وضمن نطاقك |
| `23514` | قيمة غير مسموح بها وفق قيود قاعدة البيانات |
| `42501` | غير مصرّح بتنفيذ هذه العملية على هذا السجل |

### 10.8 قرارات تنفيذ موثّقة (E)

- **لا ترحيل جديد في E:** مخطط `016`/`018`/`020` مكتمل. حارس «الإعلان الموجّه يجب أن
  يملك جمهوراً قبل النشر» **طبقة تطبيق فقط** (خيار إضافة قيد قاعدة مُوثَّق في
  `08-open-questions.md`).
- **`AnnouncementsManager` يقبل `defaultAudienceScope` اختيارياً:** الصفحة تحسب
  `coversUniversity` عبر `canAccessScope(context, { universityId, null×6 })` على
  الجامعات المقروءة، وتجعل الافتراضي `"targeted"` لمسؤول الكلية/المندوب، تجنّباً لرفض
  RLS المؤكّد (`42501`) عند إنشاء إعلان جامعي عام خارج نطاقه.
- **`addAnnouncementTargetAction` يرفض الإعلان المؤرشف** (حارس طبقة تطبيق إضافي).
- **إضافة `AcademicManager.rowActions`/`detailExtra`:** خاصيتان اختياريتان متوافقتان
  رجعياً لإظهار زر «نشر» في خلية الإجراءات ومعاينة الإعلان في نافذة التفاصيل.

### 10.9 خارج النطاق في E

- واجهات الطالب/المندوب للإعلانات (المرحلة الفرعية H).
- المكتبة والتقويم (المرحلتان الفرعيتان F–G).
- الإشعارات (المرحلة الخامسة) — الإعلان لا يُرسل إشعاراً.

## 11. المرحلة الفرعية F — المكتبة الإلكترونية (الموارد والملفات)

**لا ترحيل جديد في F:** المخطط (`017` للموارد، و`018` لقيد مسار التخزين، و`020` لسياسات
الحاوية) مكتمل ومُختبر. F **طبقة تطبيق فقط**: طبقة قراءة + تحقق + إجراءات خادم (منها رفع
ملف عبر `multipart/form-data`) + واجهة إدارة.

### 11.1 طبقة القراءة (`@/lib/data/resources`)

**خادم فقط.** تعيد ما تسمح به سياسات RLS فقط؛ الجداول الفارغة حالة صحيحة.

```ts
interface ResourcesSnapshot {
  resources: Row<"resources">[];
  /** قراءة مقيّدة بـRLS لبناء اسم الرافع؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

loadResourcesSnapshot(client?): Promise<ResourcesSnapshot | null>  // null = بيئة غير مهيأة
mapResources(snapshot, academic, courses, offerings): AcademicResource[]
overviewFromResources(snapshot): { total: number; active: number; archived: number }
```

- يُقرأ الجدولان مرة واحدة (`Promise.all`)؛ الموارد تُرتَّب `created_at desc`.
- تُبنى النماذج في الذاكرة: أسماء الجامعة/الكلية/التخصص/المستوى/الدفعة/الشعبة من لقطة
  الهيكل الأكاديمي، واسم المقرر من `mapCourses`، ووصف الطرح من `mapCourseOfferings`،
  واسم الرافع من `profiles` (مقيّد بـRLS).
- `scopeSummary` نص عربي مجمّع للعرض (جامعة/كلية/مقرر/تخصص/مستوى/دفعة/شعبة) يُبنى في
  الذاكرة، ولا يُرسَل إلى القاعدة.
- **لا يُعاد `storage_path` ولا أي رابط إلى الواجهة** — العميل لا يعرف مسار الملف؛ التنزيل
  يجري عبر إجراء خادم يولّد رابطاً موقّعاً.

### 11.2 طبقة التحقق (`@/lib/validation/resources`)

وحدة نقية (بلا تبعيات واجهة) تُستدعى على الخادم داخل الإجراء:

```ts
const ALLOWED_EXTENSIONS: readonly string[];   // pdf, doc, docx, ppt, pptx, xls, xlsx,
                                               // txt, csv, rtf, odt, ods, odp,
                                               // png, jpg, jpeg, gif, webp, zip
const ALLOWED_MIME_TYPES: readonly string[];   // مطابق لكل امتداد مسموح
const MAX_RESOURCE_BYTES = 20 * 1024 * 1024;   // 20 م.ب

sanitizeFileName(name: unknown): string        // اسم عرض آمن (بلا مسار/محارف تحكّم، ≤150)
extensionOf(name: string): string              // امتداد صغير من آخر نقطة، أو ""
validateResourceFile(input): { ok: true } | { ok: false; message: string }
validateResourceInput(raw): { ok: true; value } | { ok: false; fieldErrors }
```

- **الامتداد قائمة سماح مغلقة (allowlist)**، فلا تُقبل الملفات التنفيذية/الخطرة
  (`exe`, `bat`, `cmd`, `sh`, `js`, `msi`, `dll`, …) بحكم البناء لا بحكم قائمة حظر.
- التحقق من **الامتداد + MIME + الحجم** معاً؛ الحجم ≤ `MAX_RESOURCE_BYTES` (> 0).
- `sanitizeFileName` **لا يُستخدم لبناء مسار التخزين إطلاقاً** — مسار التخزين يُولَّد على
  الخادم من `university_id` ومعرّف الصف (انظر 11.4)؛ الاسم المُنظَّف يُحفظ فقط كبيانات
  عرض في `file_name`.

### 11.3 الإجراءات (`@/features/library/resource-actions`)

| الإجراء | الحمولة | الصلاحية | الأثر |
| --- | --- | --- | --- |
| `createResourceAction(formData)` | `FormData`: `file` + حقول النطاق/الوصف/التصنيف | `library.manage` | إدراج صف `resources` ثم رفع الملف إلى الحاوية الخاصة |
| `archiveResourceAction({ id })` | `{ id: string }` | `library.manage` | تغيير `status` إلى `archived` (لا حذف) |
| `createResourceDownloadUrlAction({ id })` | `{ id: string }` | `library.read` | توليد signed URL قصير العمر بعد التحقق من الصف والنطاق |

جميعها `async` تُستدعى من مكوّن عميل، وكل إجراء **يتحقق بنفسه** من الجلسة والدور
(`getCurrentUser` + `getViewerContext`/`contextHasPermission`)؛ لا اعتماد على الوسيط ولا
على إخفاء الأزرار.

```ts
type ResourceDownloadResult =
  | { status: "success"; url: string; fileName: string }
  | { status: "error"; message: string };
```

**تسلسل الرفع (`createResourceAction`) — «الصف أولاً ثم الملف»:**

1. جلسة + صلاحية `library.manage`، وإلا `{ status: "error" }`.
2. `validateResourceFile` (امتداد/MIME/حجم) و`validateResourceInput` (العنوان/الوصف/التصنيف
   وسلسلة الأبعاد) → أخطاء حقل عند الفشل.
3. اشتقاق `university_id` على الخادم (من الطرح ← المقرر ← الكلية، أو من الحقل مباشرةً
   عند غياب الطرح/المقرر) — **لا يُقبل `college_id` من العميل**؛ ويُشتق عبر نفس منطق
   `resources_scope_guard` عند وجود طرح.
4. **إدراج صف `resources`** (بـ`status='active'`) وتوليد المسار الآمن
   `<university_id>/<resource_id>.<ext>`.
5. **رفع الملف** إلى الحاوية `academic-files` على المسار المولَّد.
6. عند فشل الرفع: **أرشفة الصف فوراً** (تعويض) ثم إعادة خطأ عام — لتقليل السجلات اليتيمة
   (انظر 11.4 لسبب عدم إمكان حذف الملف).
7. `writeAuditLog` (نجاح)، ثم `revalidatePath`.

**سبب «الصف أولاً ثم الملف» (قرار موثّق):** الحاوية `academic-files` **بلا سياسة DELETE**،
فلو رُفع الملف أولاً ثم فشل الإدراج لتُرِك **ملف يتيم لا يمكن حذفه** من طبقة التطبيق. عكس
الترتيب يترك — في أسوأ الحالات — **صفاً مؤرشفاً** يمكن للمشرف رؤيته ومعالجته. المخاطرة
الأقل اختيرت عن قصد.

**تسلسل التنزيل (`createResourceDownloadUrlAction`):**

1. جلسة + صلاحية `library.read`.
2. قراءة صف المورد عبر عميل الجلسة (RLS): إن لم يُرَ الصف (خارج النطاق/غير موجود) → خطأ
   عام بلا كشف وجوده.
3. `client.storage.from("academic-files").createSignedUrl(path, 60, { download: fileName })`
   — **TTL = 60 ثانية**، مع فرض اسم التنزيل.
4. إعادة `{ status: "success", url, fileName }`؛ العميل ينشئ `<a download>` وينقرها.

### 11.4 مسار التخزين والقرارات الأمنية

- **المسار:** `<university_id>/<resource_id>.<ext>` (بادئة المجلد = UUID الجامعة). هذا
  يطابق قيد `018` (`storage_path like university_id::text || '/%'`) وسياسات `020`
  (`is_in_university(storage_university_id(name))`). **لا يُشتق من اسم المستخدم إطلاقاً.**
- **الرابط العام ممنوع:** لا يُخزَّن رابط عام ولا يُعاد؛ القاعدة تخزّن `storage_path` فقط،
  والتنزيل دائماً عبر signed URL قصير العمر بعد فحص RLS في طبقة الخادم.
- **حدود الجسم (الوضع الحالي):** رفع الملف يمرّ عبر Server Action (بلا route handler)
  وعبر الوسيط `src/proxy.ts` الذي يطابق `/admin/:path*`، لذا ضُبط
  `experimental.serverActions.bodySizeLimit` على `"21mb"` و
  `experimental.proxyClientMaxBodySize` على `"22mb"` — أي أعلى من سقف التطبيق ٢٠ م.ب
  بهامش يكفي لترويسات multipart، وبحد وسيط أعلى من حد الإجراء حتى تُرفض الزيادة
  في الطبقة الصحيحة بدل اقتطاع جسم قانوني بصمت (الافتراضيان 1 م.ب و10 م.ب على التوالي).
- **سقف الحجم النهائي** و**`allowed_mime_types` على مستوى الحاوية** بندان مفتوحان
  (`08-open-questions.md` §7).

### 11.5 ترجمة الأخطاء (إضافة F)

| رمز PostgreSQL | الرسالة العربية (`dbError`) |
| --- | --- |
| `23503` | مرجع غير صالح: تأكّد من وجود العنصر وضمن نطاقك |
| `23514` | قيمة غير مسموح بها وفق قيود قاعدة البيانات |
| `42501` | غير مصرّح بتنفيذ هذه العملية على هذا السجل |
| `23505` | هذا السجل موجود بالفعل (تكرار) |

أخطاء طبقة التطبيق (امتداد/MIME/حجم/عنوان/سلسلة أبعاد) تُعاد كـ`fieldErrors` مباشرةً من
`validateResourceFile`/`validateResourceInput` بلا مرور على القاعدة.

### 11.6 قرارات تنفيذ موثّقة (F)

- **مدير مخصّص `ResourcesManager` بدل `AcademicManager`:** المدير العام لا يدعم رفع ملف
  (`FormData`) ولا توليد signed URL. لذلك كُتب مكوّن عميل مستقلّ، مع إعادة استخدام نفس
  مكوّنات الواجهة (`DataTable`, `Modal`, `FormField`, `Select`, `Pagination`, `useToast`).
- **لا ربط بالمدير العام:** `AcademicEntity` **لم** يُوسَّع بكيان `resource` (لاختلاف شكل
  الحمولة: ملف + مرحلتان).
- **الأرشفة بدل الحذف:** لا سياسة DELETE على `resources`؛ الأرشفة تغيّر الحالة فقط وتبقيه
  في القاعدة.
- **`college_id` يُشتق دائماً على الخادم** (طرح ← مقرر ← كلية)، ولا يُقبل من العميل.
- **إضافة عرض فقط:** `formatFileSize` في `@/lib/format`، وتسميات
  `RESOURCE_STATUS_LABELS`/`RESOURCE_TYPE_LABELS`/`resourceTypeLabel` في
  `@/lib/status-labels`، وخيارات `RESOURCE_TYPE_OPTIONS`/`RESOURCE_STATUS_OPTIONS` في
  `@/features/shared/academic-options`.

### 11.7 خارج النطاق في F

- واجهات الطالب/المندوب للمكتبة (المرحلة الفرعية H) — `/student/library` و
  `/delegate/resources` ما زالتا صفحتين تجريبيتين (بيانات وهمية).
- التقويم الأكاديمي (المرحلة الفرعية G).
- البحث المتقدّم/الفهرسة النصّية الكاملة (نصي فقط في طبقة العميل حالياً).
- ضبط `allowed_mime_types` على مستوى الحاوية (بند مفتوح).

## 12. المرحلة الفرعية G — الاختبارات والتقويم الأكاديمي

**لا ترحيل جديد في G:** المخطط (`018_exams_and_calendar.sql` للجداول والقيود والحارس،
و`020_scope_container_fix.sql` لتصحيح اتجاه النطاق) مكتمل ومُختبر. G **طبقة تطبيق فقط**:
طبقتا قراءة + تحقق + كيانا CRUD في المدير العام + إجراءان مخصّصان + واجهتا إدارة
وواجهتا عرض للطالب.

### 12.1 طبقتا القراءة

`@/lib/data/exams` و`@/lib/data/calendar` — **خادم فقط**، تعيدان ما تسمح به RLS فقط؛
الجداول الفارغة حالة صحيحة، و`null` تعني بيئة غير مهيأة.

```ts
// exams
interface ExamsSnapshot { exams: Row<"exams">[]; profiles: Array<{id:string; full_name:string}> }
loadExamsSnapshot(client?): Promise<ExamsSnapshot | null>
mapExams(snapshot, offerings): AcademicExam[]
overviewFromExams(rows, today?): ExamsOverview         // total/scheduled/upcoming/cancelled
upcomingExams(rows, today?): AcademicExam[]            // scheduled && date >= today
detectExamConflicts(rows): ExamConflict[]              // تحذيري فقط — انظر 12.6

// calendar
interface CalendarSnapshot { events: Row<"academic_calendar_events">[]; profiles: … }
loadCalendarSnapshot(client?): Promise<CalendarSnapshot | null>
mapCalendarEvents(snapshot, academic): AcademicCalendarEvent[]
overviewFromCalendar(rows): { total, published, draft, archived }
buildCalendarEntries(events, exams, { includeDrafts? }): CalendarEntry[]
upcomingCalendarEntries(entries, today?): CalendarEntry[]
```

- تُقرأ الجداول مرة واحدة (`Promise.all`)، ثم تُبنى النماذج في الذاكرة: اسم المقرر/الطرح
  من لقطة المقررات، وأسماء النطاق من لقطة الهيكل الأكاديمي، واسم المُنشئ من `profiles`
  (مقيّد بـRLS). لا استعلامات متداخلة في حلقات العرض.
- الجمهور الأكاديمي للاختبار **يُشتقّ من الطرح** (`offering_id`) في طبقة القراءة وفي
  إجراءات الكتابة — لا يُقبل من العميل.

### 12.2 طبقتا التحقق

`@/lib/validation/exams` و`@/lib/validation/calendar` — وحدتان نقيتان تُطابقان قيود
`018` وتُعيدان قيمة مُطبَّعة أو `fieldErrors`:

| الدالة | أبرز القيود |
| --- | --- |
| `validateExamInput` | uuid الطرح؛ النوع من القائمة المغلقة؛ العنوان ١..٢٠٠؛ تاريخ ISO؛ الوقتان معاً أو لا شيء وبترتيب صحيح؛ المدة عدد موجب؛ المكان ١..١٥٠؛ الملاحظات ≤٢٠٠٠ |
| `validateCalendarEventInput` | uuid الجامعة + سلسلة الأبعاد (كلية←تخصص←مستوى←دفعة، سنة←فصل)؛ العنوان ٢..٢٠٠؛ الوصف ≤٥٠٠٠؛ النوع من القائمة المغلقة؛ نافذة زمنية صحيحة؛ الحالة من القائمة المغلقة |

**قرار زمني موثّق (G):** حقول `datetime-local` تصل بلا منطقة زمنية؛ تُطبَّع صراحةً إلى
ISO-8601 بصيغة **UTC** (`...Z`) قبل الإرسال لأن القاعدة تخزّن `timestamptz`. استقبال العرض
يفعل العكس (`toInputInstant` يأخذ أول ١٦ حرفاً)، فلا إزاحة صامتة بين الحفظ والعرض.

### 12.3 كيانا المدير العام (`@/features/admin/academic-actions`)

وُسِّعت قائمة السماح الخادمية `ENTITIES` و`AcademicEntity` بـ`exam` و`calendar_event`،
فأصبحا يستفيدان من `createAcademicRecordAction` / `updateAcademicRecordAction` /
`archiveAcademicRecordAction` نفسه:

| الكيان | الجدول | الصلاحية |_CREATE_ | _UPDATE_ |
| --- | --- | --- | --- | --- |
| `exam` | `exams` | `exams.manage` | `status='scheduled'`، `created_by=uid`، الجامعة من الطرح للتدقيق | الطرح ثابت؛ الحالة لا تُعدَّل من النموذج |
| `calendar_event` | `academic_calendar_events` | `calendar.manage` | `status='draft'` دائماً، `created_by=uid` | الجامعة ثابتة (تُقرأ من الصف)؛ الحالة لا تُعدَّل من النموذج |

النشر والإلغاء **ليسا** تعديلاً حراً؛ لهما إجراءان مخصّصان (12.4).

### 12.4 الإجراءات المخصّصة (`@/features/exams-calendar/exams-calendar-actions`)

| الإجراء | الحمولة | الصلاحية | الأثر |
| --- | --- | --- | --- |
| `cancelExamAction` | `{ id: string }` | `exams.manage` | `status='cancelled'` بدل الحذف؛ يرفض الملغى والمؤرشف؛ الجامعة للتدقيق من الطرح |
| `publishCalendarEventAction` | `{ id: string }` | `calendar.publish` | `status='published'`؛ يرفض المنشور والمؤرشف؛ الحارس `calendar_publish_guard` يضبط `published_at` ويتحقق من الصلاحية مجدداً |

كل إجراء يتحقق بنفسه من الجلسة (`getViewerContext`) والصلاحية (`hasPermission`) قبل
القراءة، ثم يعتمد على RLS في التحديث النهائي. معرّف الصف يُتحقَّق من كونه UUID قبل الاستخدام.

### 12.5 الواجهات

| المسار | المكوّن | المصدر |
| --- | --- | --- |
| `/admin/exams` | `ExamsManager` | `loadExamsSnapshot` + لوحة تعارضات تحذيرية + زر إلغاء |
| `/admin/calendar` | `CalendarManager` | `loadCalendarSnapshot` + قوائم نطاق متتالية + زر نشر + عرض مواعيد الاختبارات للعلم |
| `/student/exams` | `AcademicExamsView` | اختبارات الطالب من `exams` (قادمة/سابقة) عبر RLS |
| `/student/calendar` | `AcademicCalendarView` | تقويم موحّد: أحداث منشورة + اختبارات من مصدرها، بلا صفوف مكرّرة |

أُضيف `datetime-local` إلى `CrudFieldSpec`، وأُضيفت خيارات/تسميات الحالات والأنواع
للاختبارات والتقويم في `academic-options` و`status-labels`. أي فشل في تهيئة البيانات
يعرض تنبيه «خدمة البيانات غير مهيأة» بدل أي بيانات وهمية.

### 12.6 كشف التعارضات — تحذير غير حاجز (قرار المالك)

`detectExamConflicts` يكتشف حالتين فقط من البيانات المقروءة: (1) اختباران للطرح نفسه
بال اليوم نفسه بوقت متداخل، (2) اختباران في المكان نفسه بالجامعة نفسها في اليوم نفسه
بوقت متداخل. يتجاهل الملغي/المؤرشف ولا يفترض تعارضاً عند غياب وقت أيٍّ منهما.
النتيجة **لوحة تنبيه أعلى الجدول فقط**: لا تمنع الحفظ، ولا تُضيف قيد قاعدة، ولا تفرض
قاعدة أكاديمية غير معتمدة.

### 12.7 مصفوفة الصلاحيات (عقد الوصول في G)

| الإجراء | الصلاحية | قيد RLS الإضافي |
| --- | --- | --- |
| قراءة اختبار | `exams.read` | `offering_matches_student(...)` للطالب / `offering_in_scope(...)` للإداري |
| إنشاء/تعديل/أرشفة اختبار | `exams.manage` | `offering_in_scope(...)` (النطاق من الطرح) |
| إلغاء اختبار | `exams.manage` | نفس قيد الإنشاء (النطاق من الطرح) |
| قراءة حدث تقويم | `calendar.read` | `can_view_calendar_event(id)` (منشور + نطاق) أو `calendar_event` داخل نطاق الإدارة |
| إنشاء/تعديل/أرشفة حدث | `calendar.manage` | `scope_covers(...)` على أبعاد الحدث |
| نشر حدث | `calendar.publish` | حارس `calendar_publish_guard` + RLS |

`student` يملك `exams.read`/`calendar.read` فقط؛ لا يملك أي صلاحية `manage`.

### 12.8 إعادة التحقق (Revalidation)

| الإجراء | مسارات تُبطَل |
| --- | --- |
| CRUD اختبار / إلغاء | `/admin/exams`, `/admin`, `/student/exams`, `/student/calendar` |
| CRUD حدث / نشر | `/admin/calendar`, `/admin`, `/student/calendar` |

### 12.9 ترجمة الأخطاء (إضافة G)

| رمز PostgreSQL | الرسالة العربية (`dbError`) |
| --- | --- |
| `23503` | مرجع غير صالح: تأكّد من وجود العنصر وضمن نطاقك |
| `23514` | قيمة غير مسموح بها وفق قيود قاعدة البيانات |
| `42501` | غير مصرّح بتنفيذ هذه العملية على هذا السجل |

### 12.10 قرارات تنفيذ موثّقة (G)

- **لا ترحيل جديد، ولا تكرار بيانات:** مواعيد الاختبارات تُقرأ من `exams` وتُعرض في
  التقويم الموحّد عبر `source: 'exam'` دون Create صفوف تقويم موازية (منع ازدواج الحقيقة).
- **الحالة انتقالات صريحة:** الإلغاء/النشر/الأرشفة تغيير حالة فقط؛ لا سياسة DELETE على
  `exams` ولا على `academic_calendar_events`.
- **النشر منفصل عن الإنشاء:** كل حدث يُنشأ `draft`، ويحتاج `calendar.publish` صريحاً.
- **`AcademicEntity` و`ENTITIES` وُسِّعا** بكيانين بدل مديرين مستقلين (بخلاف F الذي احتاج
  ملفات). الإجراءات المخصّصة بقيت منفصلة لأنها انتقالات حالة بصلاحية مختلفة.

### 12.11 خارج النطاق في G

- واجهة المندوب `/delegate/exams` ما زالت صفحة تجريبية (بيانات وهمية) — استكمال لوحة
  المندوب وربطها بالبيانات الحقيقية في **H**؛ القياس الأمني لمنع المندوب من تجاوز نطاقه
  مفروض في RLS ومُختبر في `09`.
- الإشعارات عند نشر اختبار/حدث (المرحلة الخامسة) — لم يُبدأ بها.
- امتحانات إلكترونية/تصحيح/درجات (ممنوع في المرحلة الرابعة).
