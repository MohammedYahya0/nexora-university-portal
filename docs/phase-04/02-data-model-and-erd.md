# المرحلة الرابعة — نموذج البيانات وERD (المرحلة الفرعية B)

> **التاريخ:** 2026-11-18 · **الحالة:** مُنفَّذ — الترحيلات `013`–`022` (طُبِّقت وتحقّقت).
> **المبدأ:** إضافي فقط (لا تعديل كاسر). كل جدول جديد يرث أنماط المشروع:
> `uuid` افتراضي، `status` نصي بقيد `check`، `created_at/updated_at` + trigger `set_updated_at`،
> مفاتيح مركّبة لفرض سلامة السلسلة الأكاديمية، وفهارس على أعمدة الاستعلام.
>
> **ملاحظة:** الترحيل `021` (المرحلة الفرعية C) إضافي وتحصيني فقط — قيد `check` يمنع
> شعبة بلا دفعة في الطرح، اكتشفه اختبار `12` (انظر `06-test-plan-and-results.md` §5.3).
>
> **ملاحظة:** الترحيل `022` (المرحلة الفرعية D) إضافي وتحصيني فقط — trigger
> `lectures_schedule_offering_guard` يضمن أن الحصة المرتبطة بمحاضرة تتبع الطرح نفسه
> (انظر `06-test-plan-and-results.md` §10.2).

## 1. الجداول الجديدة (10)

| الجدول | الغرض |
| --- | --- |
| `courses` | تعريف المقرر الأساسي (مرة واحدة) |
| `course_major_levels` | ربط المقرر بأكثر من تخصص/مستوى (بلا تكرار سجل المقرر) |
| `course_offerings` | طرح المقرر لتخصص/مستوى/دفعة/شعبة/سنة/فصل محدد |
| `schedules` | حصص الجدول الأسبوعية المتكررة |
| `lectures` | المحاضرات المؤرّخة (حدث تعليمي بتاريخ) |
| `announcements` | الإعلانات |
| `announcement_targets` | الجمهور المستهدف للإعلان (صفوف متعددة) |
| `resources` | بيانات ملفات المكتبة (metadata؛ الملف في Storage) |
| `exams` | الاختبارات ومواعيدها |
| `academic_calendar_events` | أحداث التقويم الأكاديمي |

**تعديل إضافي واحد على جدول قائم:** `semesters` يُضاف قيد `UNIQUE (id, academic_year_id)`
لتمكين مفتاح مركّب من الطرح (آمن: `id` فريد أصلاً).

## 2. ERD (العلاقات)

```mermaid
erDiagram
  universities ||--o{ courses : "has"
  colleges ||--o{ courses : "optional owner"
  courses ||--o{ course_major_levels : "mapped to"
  majors ||--o{ course_major_levels : ""
  levels ||--o{ course_major_levels : "optional"
  courses ||--o{ course_offerings : "offered as"
  majors ||--o{ course_offerings : ""
  levels ||--o{ course_offerings : ""
  cohorts ||--o{ course_offerings : "optional"
  sections ||--o{ course_offerings : "optional"
  academic_years ||--o{ course_offerings : ""
  semesters ||--o{ course_offerings : ""
  course_offerings ||--o{ schedules : "weekly slots"
  course_offerings ||--o{ lectures : "dated sessions"
  schedules ||--o{ lectures : "optional origin"
  course_offerings ||--o{ exams : "has exams"
  universities ||--o{ announcements : ""
  announcements ||--o{ announcement_targets : "targets"
  universities ||--o{ resources : ""
  course_offerings ||--o{ resources : "optional"
  universities ||--o{ academic_calendar_events : ""
  semesters ||--o{ academic_calendar_events : "optional"
```

## 3. مواصفات الجداول

### 3.1 `courses`
| العمود | النوع | قيود |
| --- | --- | --- |
| `id` | uuid | PK |
| `university_id` | uuid | NOT NULL، FK → `universities(id)` |
| `college_id` | uuid | اختياري |
| `code` | text | NOT NULL، 1..20 |
| `name_ar` | text | NOT NULL، 2..200 |
| `name_en` | text | اختياري، 2..200 |
| `description` | text | اختياري ≤ 2000 |
| `credit_hours` | numeric(4,1) | اختياري، 0..30 |
| `status` | text | افتراضي `active`، ∈ (`active`,`inactive`,`archived`) |
| `created_by` | uuid | FK → `profiles(id)` |
| `created_at`,`updated_at` | timestamptz | NOT NULL |

قيود: `unique (id, university_id)` · `unique (university_id, code)` ·
`FK (college_id, university_id) → colleges(id, university_id)`.
فهارس: `(university_id)`, `(college_id)`, `(status)`.

### 3.2 `course_major_levels`
`id` PK · `course_id` NOT NULL FK→`courses(id)` CASCADE · `major_id` NOT NULL FK→`majors(id)` CASCADE ·
`level_id` اختياري FK مركّب `(level_id, major_id) → levels(id, major_id)` · `created_at`.
قيود فريدة جزئية: `(course_id, major_id)` عند `level_id IS NULL`، و`(course_id, major_id, level_id)`
عند `level_id IS NOT NULL`. فهارس: `(course_id)`, `(major_id)`, `(level_id)`.

### 3.3 `course_offerings`
`id` PK · `course_id` · `university_id` · `college_id` · `major_id` · `level_id` (كلها NOT NULL) ·
`cohort_id`? · `section_id`? · `academic_year_id` · `semester_id` (NOT NULL) · `instructor_name`? ·
`status` (افتراضي `active`) · `created_by`? · `created_at/updated_at`.

مفاتيح مركّبة: `(course_id, university_id)`, `(college_id, university_id)`, `(major_id, college_id)`,
`(level_id, major_id)`, `(cohort_id, level_id)`, `(section_id, cohort_id)`,
`(semester_id, academic_year_id)`. `unique (id, university_id)`.
قيد `check`: `section_id is null or cohort_id is not null` (لا شعبة بلا دفعة — الترحيل `021`؛
لأن المفتاح المركّب `(section_id, cohort_id)` بسلوك `MATCH SIMPLE` لا يمنعها بنفسه).
قيود فريدة جزئية للطرح (تمنع التكرار):
- `(course_id, semester_id, major_id, level_id)` عند غياب الدفعة والشعبة.
- `(course_id, semester_id, cohort_id)` عند وجود الدفعة وغياب الشعبة.
- `(course_id, semester_id, section_id)` عند وجود الشعبة.

فهارس: `(university_id)`, `(course_id)`, `(major_id, level_id)`, `(semester_id)`, `(cohort_id)`.

### 3.4 `schedules`
`id` PK · `offering_id` NOT NULL FK→`course_offerings(id)` CASCADE · `day_of_week` smallint NOT NULL
(0=الأحد … 6=السبت) · `start_time`/`end_time` time NOT NULL · `room`? · `session_type` (افتراضي
`lecture`) · `status` (افتراضي `scheduled`) · `created_by`? · `created_at/updated_at`.
قيود: `day ∈ 0..6` · `end_time > start_time` · `session_type ∈ (lecture,lab,tutorial,seminar,other)` ·
`status ∈ (scheduled,cancelled,modified,archived)`.
**trigger `schedules_conflict_guard`** (قبل الإدراج/التعديل) يمنع تعارض نفس القاعة (غير الفارغة) أو
نفس مجموعة الحضور (الشعبة إن وُجدت، وإلا الدفعة) في نفس اليوم مع تداخل زمني، ضمن نفس الجامعة،
مع تجاهل الحصص الملغاة/المؤرشفة. فهارس: `(offering_id)`, `(offering_id, day_of_week)`.

### 3.5 `lectures`
`id` PK · `offering_id` NOT NULL FK CASCADE · `schedule_id`? FK→`schedules(id)` SET NULL ·
`lecture_date` date NOT NULL · `start_time`?/`end_time`? · `room`? · `topic`? · `status`
(افتراضي `scheduled`) · `notes`? · `created_by`? · `created_at/updated_at`.
قيود: `end_time > start_time` عند وجودهما · `status ∈ (scheduled,cancelled,modified,archived)`.
فهارس: `(offering_id, lecture_date)`, `(schedule_id)`.
**trigger `lectures_schedule_offering_guard`** (الترحيل `022`، قبل الإدراج/التعديل) يرفض
`23514` إن كانت الحصة المرتبطة تتبع طرحاً مختلفاً عن طرح المحاضرة.

### 3.6 `announcements`
`id` PK · `university_id` NOT NULL FK · `title` (2..200) · `body` (1..10000) ·
`status` ∈ (`draft`,`published`,`archived`) · `priority` ∈ (`low`,`normal`,`high`,`urgent`) ·
`audience_scope` ∈ (`university`,`targeted`) · `published_at`? · `starts_at`? · `ends_at`? ·
`created_by`? · `created_at/updated_at`.
قيود: `unique (id, university_id)` · `ends_at >= starts_at` عند وجودهما · المنشور يتطلّب `published_at`.
فهرس: `(university_id, status, published_at desc)`.

### 3.7 `announcement_targets`
`id` PK · `announcement_id` NOT NULL · `university_id` NOT NULL ·
`college_id`?/`department_id`?/`major_id`?/`level_id`?/`cohort_id`?/`section_id`? · `created_at`.
مفاتيح مركّبة: `(announcement_id, university_id) → announcements(id, university_id)` CASCADE،
و`(college_id, university_id)`, `(department_id, college_id)`, `(major_id, college_id)`,
`(level_id, major_id)`, `(cohort_id, level_id)`, `(section_id, cohort_id)`.
قيد سلسلة النطاق + «ليس فارغاً» (بُعد واحد على الأقل).
فهرس فريد على الأبعاد مع `coalesce` إلى uuid صفري لمنع التكرار.

### 3.8 `resources`
`id` PK · `university_id` NOT NULL · `college_id`?/`course_id`?/`offering_id`?/`major_id`?/`level_id`?/
`cohort_id`?/`section_id`? · `title` (2..200) · `description`? · `resource_type` ∈
(`lecture`,`summary`,`reference`,`book`,`assignment`,`sample`,`other`) · `storage_path` NOT NULL ·
`file_name`? · `mime_type`? · `file_size`? (>0) · `status` ∈ (`active`,`archived`) · `uploaded_by`? ·
`created_at/updated_at`.
قيود: قيد `storage_path` يبدأ بـ`university_id::text || '/'` · مفاتيح مركّبة للسلسلة (كالإعلانات)
مع `course_id`/`offering_id`. **trigger `resources_scope_guard`** يشتقّ النطاق من الطرح/المقرر عند
وجودهما لضمان الاتساق. فهارس: `(university_id)`, `(course_id)`, `(offering_id)`, `(major_id, level_id)`,
`(resource_type)`, `(status)`.

### 3.9 `exams`
`id` PK · `offering_id` NOT NULL FK CASCADE · `exam_type` ∈ (`midterm`,`final`,`quiz`,`practical`,`oral`,`other`) ·
`title`? · `exam_date` date NOT NULL · `start_time`?/`end_time`? · `duration_minutes`? (>0) · `location`? ·
`status` ∈ (`scheduled`,`cancelled`,`modified`,`archived`) · `notes`? · `created_by`? · `created_at/updated_at`.
فهارس: `(offering_id, exam_date)`.

### 3.10 `academic_calendar_events`
`id` PK · `university_id` NOT NULL · `academic_year_id`? · `semester_id`? · `title` (2..200) ·
`description`? (≤5000) · `event_type` ∈ (`semester_start`,`semester_end`,`holiday`,`exam_period`,`registration`,`event`,`other`) ·
`starts_at` timestamptz NOT NULL · `ends_at`? · `all_day` bool · `college_id`?/`major_id`?/`level_id`?/`cohort_id`? ·
`status` ∈ (`draft`,`published`,`archived`) · `published_at`? · `created_by`? · `created_at/updated_at`.
قيود: `(academic_year_id, university_id) → academic_years(id, university_id)` ·
`(semester_id, academic_year_id) → semesters(id, academic_year_id)` · مفاتيح سلسلة الكلية/التخصص/المستوى/الدفعة ·
`ends_at >= starts_at`. فهارس: `(university_id, starts_at)`, `(academic_year_id)`, `(semester_id)`, `(status)`.

## 4. قرارات التصميم

- **`schedules` مقابل `lectures`:** الحصة (`schedules`) تكرار أسبوعي؛ المحاضرة (`lectures`) حدث
  مؤرّخ مستقل قابل للإلغاء/التعديل. لا خلط بين موعد المحاضرة وملفها (`resources` بنوع `lecture`).
- **التوقيت:** أوقات الحصص `time` محلية (بدون منطقة زمنية) لأن الجدول الأسبوعي جدار ساعة.
  أحداث التقويم `timestamptz` (UTC) لأنها لحظات. العرض محلي في الواجهة.
- **الربط الأكاديمي:** يُعبَّر عنه بمفاتيح مركّبة تفرض اتساق السلسلة (لا تخصص من كلية أخرى، إلخ).
- **المحاضر:** نص حر (`instructor_name`) لعدم وجود جدول `instructors` (قرار د5).
- **التصنيفات:** نص + `check` (قرار د4)، قابلة للتحويل لكتالوج لاحقاً.
- **لا حذف نهائي:** كل الجداول بأرشفة/حالة؛ الاستثناءات `course_major_levels` (ربط) و`announcement_targets`
  (تابعة للإعلان) تُحذف تسلسلياً مع أبيها.

## 5. الفهارس والقيود — الملخّص

- فهارس جديدة: ~30 فهرساً على أعمدة الربط والحالة والتاريخ.
- قيود FK مركّبة: تفرض السلسلة الأكاديمية على الطرح والاستهداف والموارد والتقويم.
- قيود فريدة: كود المقرر داخل الجامعة، الطرح بلا تكرار، الاستهداف بلا تكرار، ربط المقرر.
- قيود `check`: الحالات، أطوال النصوص، صحة الأوقات والنطاقات.
