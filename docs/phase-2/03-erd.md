# المرحلة الثانية — مخطط العلاقات (ERD)

> **الحالة:** ✅ معتمَد من المالك (2026-11-16) — البوابة الأولى مقفلة.
> **صيغة المخطط:** Mermaid ER Diagram (يُعرض في أي عارض يدعم Mermaid، مثل GitHub أو VS Code).
> **قاعدة:** لا SQL ولا ترحيلات قبل الاعتماد. (تم الاعتماد.)

---

## 1. المخطط الكامل (نظرة شاملة)

```mermaid
erDiagram
  UNIVERSITIES ||--o{ COLLEGES : "تحتوي"
  UNIVERSITIES ||--o{ ACADEMIC_YEARS : "تقويم"
  COLLEGES ||--o{ DEPARTMENTS : "قد تحتوي"
  COLLEGES ||--o{ MAJORS : "تحتوي"
  DEPARTMENTS ||--o{ MAJORS : "قد يضم"
  MAJORS ||--o{ LEVELS : "تحتوي"
  LEVELS ||--o{ COHORTS : "تحتوي"
  COHORTS ||--o{ SECTIONS : "قد تحتوي"
  ACADEMIC_YEARS ||--o{ SEMESTERS : "تحتوي"

  PROFILES ||--o| STUDENTS : "1:1"
  PROFILES ||--o{ STUDENT_ENROLLMENTS : "طالب"
  MAJORS ||--o{ STUDENT_ENROLLMENTS : "تخصص"
  LEVELS ||--o{ STUDENT_ENROLLMENTS : "مستوى"
  COHORTS ||--o{ STUDENT_ENROLLMENTS : "دفعة"
  SECTIONS ||--o{ STUDENT_ENROLLMENTS : "شعبة"

  ROLES ||--o{ ROLE_PERMISSIONS : "يملك"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "ممنوحة"
  PROFILES ||--o{ ROLE_ASSIGNMENTS : "يُسند له"
  ROLES ||--o{ ROLE_ASSIGNMENTS : "دور"
  PROFILES ||--o{ DELEGATE_ASSIGNMENTS : "مندوب"
  ROLES ||--o{ DELEGATE_ASSIGNMENTS : "دور"

  PROFILES ||--o{ AUDIT_LOGS : "نفّذ"
  UNIVERSITIES ||--o{ AUDIT_LOGS : "نطاق"
```

---

## 2. المخطط التفصيلي مع الحقول

### 2.1 الهيكل الأكاديمي

```mermaid
erDiagram
  UNIVERSITIES {
    uuid id PK
    text name UK
    text code UK
    text status
  }
  COLLEGES {
    uuid id PK
    uuid university_id FK
    text name
    text code
    text status
  }
  DEPARTMENTS {
    uuid id PK
    uuid college_id FK
    text name
    text code
    text status
  }
  MAJORS {
    uuid id PK
    uuid college_id FK
    uuid department_id FK "اختياري"
    text name
    text code
    text status
  }
  LEVELS {
    uuid id PK
    uuid major_id FK
    int ordinal
    text name
    text status
  }
  COHORTS {
    uuid id PK
    uuid level_id FK
    text name
    text status
  }
  SECTIONS {
    uuid id PK
    uuid cohort_id FK
    text code
    text status
  }
  ACADEMIC_YEARS {
    uuid id PK
    uuid university_id FK
    text label
    date start_date
    date end_date
    text status
  }
  SEMESTERS {
    uuid id PK
    uuid academic_year_id FK
    text label
    date start_date
    date end_date
    text status
  }

  UNIVERSITIES ||--o{ COLLEGES : ""
  UNIVERSITIES ||--o{ ACADEMIC_YEARS : ""
  COLLEGES ||--o{ DEPARTMENTS : ""
  COLLEGES ||--o{ MAJORS : ""
  DEPARTMENTS ||--o{ MAJORS : ""
  MAJORS ||--o{ LEVELS : ""
  LEVELS ||--o{ COHORTS : ""
  COHORTS ||--o{ SECTIONS : ""
  ACADEMIC_YEARS ||--o{ SEMESTERS : ""
```

### 2.2 الهوية والطلاب والانتساب

```mermaid
erDiagram
  PROFILES {
    uuid id PK "= auth.users.id"
    text full_name
    text phone
    text status
  }
  STUDENTS {
    uuid id PK "مقترح"
    text student_number
  }
  STUDENT_ENROLLMENTS {
    uuid id PK
    uuid student_id FK
    uuid major_id FK
    uuid level_id FK
    uuid cohort_id FK
    uuid section_id FK
    date start_date
    date end_date
    text status
    text reason
    uuid created_by FK
  }
  MAJORS {
    uuid id PK
  }
  LEVELS {
    uuid id PK
  }
  COHORTS {
    uuid id PK
  }
  SECTIONS {
    uuid id PK
  }

  PROFILES ||--o| STUDENTS : "1:1"
  PROFILES ||--o{ STUDENT_ENROLLMENTS : ""
  MAJORS ||--o{ STUDENT_ENROLLMENTS : ""
  LEVELS ||--o{ STUDENT_ENROLLMENTS : ""
  COHORTS ||--o{ STUDENT_ENROLLMENTS : ""
  SECTIONS ||--o{ STUDENT_ENROLLMENTS : ""
```

### 2.3 الأدوار والصلاحيات والتكليفات

```mermaid
erDiagram
  ROLES {
    uuid id PK
    text key UK
    text name_ar
    bool is_system
  }
  PERMISSIONS {
    uuid id PK
    text key UK
  }
  ROLE_PERMISSIONS {
    uuid role_id PK
    uuid permission_id PK
  }
  ROLE_ASSIGNMENTS {
    uuid id PK
    uuid profile_id FK
    uuid role_id FK
    uuid university_id FK
    uuid college_id FK
    uuid level_id FK
    date start_date
    date end_date
    text status
    uuid granted_by FK
  }
  DELEGATE_ASSIGNMENTS {
    uuid id PK
    uuid profile_id FK
    uuid role_id FK
    uuid university_id FK
    uuid college_id FK
    uuid level_id FK
    date start_date
    date end_date
    text status
    uuid assigned_by FK
  }
  PROFILES {
    uuid id PK
  }

  ROLES ||--o{ ROLE_PERMISSIONS : ""
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : ""
  PROFILES ||--o{ ROLE_ASSIGNMENTS : ""
  ROLES ||--o{ ROLE_ASSIGNMENTS : ""
  PROFILES ||--o{ DELEGATE_ASSIGNMENTS : ""
  ROLES ||--o{ DELEGATE_ASSIGNMENTS : ""
```

---

## 3. العلاقات والكاردينالية

| العلاقة | الكاردينالية | القيد |
| --- | --- | --- |
| university → colleges | 1 : N | كلية بجامعة واحدة |
| college → departments | 1 : N (اختياري) | قسم بكلية واحدة |
| college → majors | 1 : N | تخصص بكلية واحدة |
| department → majors | 1 : N (اختياري) | التخصص قد يرتبط بقسم أو لا |
| major → levels | 1 : N | مستوى بتخصص واحد |
| level → cohorts | 1 : N | (افتراض مؤقت — سؤال 3) |
| cohort → sections | 1 : N | شعبة بدفعة واحدة |
| academic_year → semesters | 1 : N | فصل بسنة واحدة |
| profile → student | 1 : 1 | سجل طالب واحد |
| student → enrollments | 1 : N | انتسابات تاريخية متعددة |
| role → permissions | N : N | عبر `role_permissions` |
| profile → role_assignments | 1 : N | أدوار متعددة |
| profile → delegate_assignments | 1 : N | تكليفات متعددة |
| scope → delegate_assignments | 1 : N | عدة مندوبين لنطاق واحد |

---

## 4. استراتيجية سلامة النطاق (Multi-Tenancy)

لأن البرومبت يمنع `scope_type + scope_id` بلا ضمان مرجعي، تُعتمد **مفاتيح مركّبة**:

1. كل جدول أب يحمل **مفتاحاً فريداً مركّباً** إضافياً:
   - `universities (id, ...)` — الجذر.
   - `colleges UNIQUE (id, university_id)`.
   - `departments UNIQUE (id, college_id)`.
   - `majors UNIQUE (id, college_id)` و`(id, department_id)`.
   - `levels UNIQUE (id, major_id)`.
   - `cohorts UNIQUE (id, level_id)`.
   - `sections UNIQUE (id, cohort_id)`.
2. الأبناء يشيرون بـ**مفاتيح أجنبية مركّبة**:
   - `colleges (university_id)` → `universities (id)`.
   - `majors (college_id)` + `majors (department_id, college_id)` → `departments (id, college_id)` **يضمن أن القسم من الكلية نفسها**.
   - `levels (major_id)` → `majors (id)`.
   - `cohorts (level_id)` → `levels (id)`.
   - `sections (cohort_id)` → `cohorts (id)`.
3. **`student_enrollments`:** مفاتيح مركّبة تربط `(major_id)`، `(level_id, major_id)`، `(cohort_id, level_id)`، `(section_id, cohort_id)` — فيُمنع انتساب «قفز» بين تخصص ومستوى لا يتبعه.
4. **التكليفات:** نفس المبدأ؛ النطاق سلسلة صحيحة من الأعلى إلى الأدنى، مع `CHECK` يمنع فجوات (لا يمكن تحديد `cohort_id` دون `level_id`… إلخ).

> **الفائدة:** حتى لو أرسل العميل UUID صحيحاً لسجل في جامعة أخرى، يرفضه القيد على مستوى PostgreSQL — لا على مستوى الواجهة.

---

## 5. قيود السلامة الحاسمة

| # | القيد | الآلية |
| --- | --- | --- |
| 1 | لا انتسابان `active` متعارضان للطالب في النطاق نفسه | فهرس فريد جزئي على `(student_id, major_id, level_id, cohort_id)` حيث `status='active'` |
| 2 | القسم والتخصص من الكلية نفسها | FK مركّب `(department_id, college_id)` |
| 3 | لا كيان أكاديمي يعبر جامعتين | مفاتيح مركّبة + `CHECK` على السلسلة |
| 4 | لا حذف نهائي لسجل أكاديمي تاريخي | `ON DELETE RESTRICT` + أرشفة منطقية |
| 5 | منع تداخل الفصول زمنياً | `CHECK`/Trigger على `start_date`/`end_date` |
| 6 | الحالة ضمن مجموعة معروفة | `CHECK` على كل عمود `status` |
| 7 | `updated_at` دقيق | Trigger موحّد `set_updated_at()` |
| 8 | لا تصعيد ذاتي للصلاحيات | RLS يمنع كتابة العميل على جداول الأدوار؛ الكتابة عبر RPC آمن |

---

## 6. مناطق الغموض (تحتاج قرار المالك)

| المنطقة | السؤال | أثر عدم الحسم |
| --- | --- | --- |
| **معنى الدفعة** | فوج قبول ثابت ينتقل، أم دفعة لكل مستوى؟ | يغيّر نموذج `cohorts` ومنطق الترقية جذرياً |
| **الأقسام** | إلزامية أم اختيارية؟ وهل تستخدمها الكلية التجريبية؟ | يحدد إلزامية `department_id` في `majors` |
| **الشعب** | شعبة واحدة أم عدة؟ ثابتة أم متغيرة؟ | يحدد علاقة `sections` وربطها بالمقررات لاحقاً |
| **أسماء المستويات** | الأول..الرابع أم مسميات رسمية؟ | يحدد قيم `levels.name` |
| **جدول `students`** | مستقل أم مدمج؟ | يحدد موقع الرقم الجامعي |
| **تسجيل المقررات** | لكل فصل أم انتساب فقط؟ | يحدد إنشاء `course_registrations` في المرحلة الرابعة |

---

## 7. كيانات المرحلة الرابعة (تحليل فقط — لا تُنشأ)

```mermaid
erDiagram
  MAJORS ||--o{ CURRICULUM_COURSES : "خطة"
  COURSES ||--o{ CURRICULUM_COURSES : ""
  COURSES ||--o{ COURSE_OFFERINGS : ""
  SEMESTERS ||--o{ COURSE_OFFERINGS : ""
  COHORTS ||--o{ COURSE_OFFERINGS : "شعبة أكاديمية"
  COURSE_OFFERINGS ||--o{ SCHEDULES : ""
  COURSE_OFFERINGS ||--o{ EXAMS : ""
```

هذه الكيانات مذكورة **للتحليل والتوافق** فقط، ولا تُنفَّذ في المرحلة الثانية/الثالثة.

---

## 8. المطلوب الآن

1. اعتماد هذا الـERD أو طلب تعديلاته.
2. الإجابة عن أسئلة القسم (6) وأسئلة `01-requirements-and-decisions.md` القسم (7) — خصوصاً **معنى الدفعة** و**جدول `students`**.

بعد ذلك فقط تبدأ البوابة الثانية (SQL وAuth وRLS والاختبارات).
