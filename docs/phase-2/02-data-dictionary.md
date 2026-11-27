# المرحلة الثانية — قاموس البيانات

> **الحالة:** ✅ معتمَد من المالك (2026-11-16).
> **الأسماء:** إنجليزية `snake_case` في قاعدة البيانات، مع وصف عربي.
> **الأنواع:** `uuid`, `text`, `citext`, `boolean`, `integer`, `date`, `timestamptz`, `jsonb`.
> هذا القاموس **تصميم أولي**؛ لا يُنفَّذ منه شيء قبل اعتماد الـERD.

## اصطلاحات عامة

- **PK:** مفتاح أساسي `uuid` بقيمة افتراضية `gen_random_uuid()`.
- **`created_at` / `updated_at`:** `timestamptz NOT NULL DEFAULT now()`؛ يُحدَّث `updated_at` عبر Trigger موحّد.
- **الأرشفة:** عمود `status` + عدم الحذف النهائي للسجلات ذات التاريخ.
- **المفاتيح المركّبة:** بعض الجداول تحمل `UNIQUE (id, university_id)` وأمثاله لتُستخدم كهدف لمفاتيح أجنبية مركّبة تضمن سلامة النطاق (انظر `03-erd.md`).
- **الترميز العربي (`name_ar`):** بعض الجداول المرجعية تحمل تسمية عربية مع `key` إنجليزي ثابت.

---

## 1. الهوية والملفات الشخصية

### 1.1 `profiles` — الملف الشخصي

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | — | PK, FK → `auth.users.id` ON DELETE CASCADE | — | نفس معرف مستخدم المصادقة |
| `full_name` | text | لا | — | — | طول ≤ 120 | الاسم الكامل |
| `phone` | text | نعم | null | — | طول ≤ 20 | هاتف اختياري |
| `status` | text | لا | `'active'` | — | CHECK ∈ `account_status` | حالة الحساب |
| `created_at` | timestamptz | لا | `now()` | — | — | تاريخ الإنشاء |
| `updated_at` | timestamptz | لا | `now()` | — | Trigger | تاريخ آخر تحديث |

> لا تُخزَّن كلمات المرور ولا البريد كحقل مكرّر (البريد في `auth.users`).

### 1.2 `students` — سجل الطالب (✅ معتمد — يُنشأ)

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | — | PK, FK → `profiles.id` ON DELETE CASCADE | — | 1:1 مع الملف الشخصي |
| `student_number` | text | نعم | null | — | UNIQUE عند وجوده | الرقم الجامعي (لم تُعتمد صيغته بعد) |
| `created_at` | timestamptz | لا | `now()` | — | — | تاريخ الإنشاء |
| `updated_at` | timestamptz | لا | `now()` | — | Trigger | تاريخ آخر تحديث |

> هذا الجدول **معتمد** بقرار المالك (2026-11-16). يُحمَل الرقم الجامعي هنا، وتبقى صيغته تُحدَّد لاحقاً من المالك.

---

## 2. الهيكل الأكاديمي

### 2.1 `universities` — الجامعات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `name` | text | لا | — | — | UNIQUE, طول ≤ 150 | اسم الجامعة |
| `code` | text | لا | — | — | UNIQUE, طول ≤ 20 | رمز مختصر فريد |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at` | timestamptz | لا | `now()` | — | — | — |
| `updated_at` | timestamptz | لا | `now()` | — | Trigger | — |

### 2.2 `colleges` — الكليات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `university_id` | uuid | لا | — | FK → `universities.id` ON DELETE RESTRICT | — | الجامعة |
| `name` | text | لا | — | — | UNIQUE `(university_id, name)` | اسم الكلية |
| `code` | text | لا | — | — | UNIQUE `(university_id, code)` | رمز الكلية |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- UNIQUE إضافي: `(id, university_id)` — هدف FK مركّب للأبناء.
- منع ارتباط كلية بجامعة غير موجود: يضمنه FK.

### 2.3 `departments` — الأقسام العلمية (اختيارية)

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `college_id` | uuid | لا | — | FK → `colleges.id` ON DELETE RESTRICT | — | الكلية |
| `name` | text | لا | — | — | UNIQUE `(college_id, name)` | الاسم |
| `code` | text | لا | — | — | UNIQUE `(college_id, code)` | الرمز |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- UNIQUE إضافي: `(id, college_id)`.
- **لا تُدخل أقسام تجريبية** — الجدول يبقى فارغاً حتى اعتماد الأسماء.

### 2.4 `majors` — التخصصات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `college_id` | uuid | لا | — | FK → `colleges.id` ON DELETE RESTRICT | — | الكلية |
| `department_id` | uuid | نعم | null | FK → `departments.id` ON DELETE RESTRICT | — | القسم (اختياري) |
| `name` | text | لا | — | — | UNIQUE `(college_id, name)` | الاسم |
| `code` | text | لا | — | — | UNIQUE `(college_id, code)` | الرمز |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **قيد اتساق:** يجب أن ينتمي `department_id` إلى نفس `college_id` (يُفرض بمفتاح مركّب أو Trigger — انظر `03-erd.md`).
- UNIQUE إضافي: `(id, college_id)`.

### 2.5 `levels` — المستويات الدراسية

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `major_id` | uuid | لا | — | FK → `majors.id` ON DELETE RESTRICT | — | التخصص |
| `ordinal` | integer | لا | — | — | UNIQUE `(major_id, ordinal)`, CHECK > 0 | الترتيب (1..n) |
| `name` | text | لا | — | — | UNIQUE `(major_id, name)` | الاسم («المستوى الأول»…) |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **عدد المستويات غير مثبّت برمجياً** — قابل للزيادة/التعديل من الإدارة.
- UNIQUE إضافي: `(id, major_id)`.

### 2.6 `cohorts` — الدفعات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `level_id` | uuid | لا | — | FK → `levels.id` ON DELETE RESTRICT | — | المستوى |
| `name` | text | لا | — | — | UNIQUE `(level_id, name)` | اسم الدفعة |
| `status` | text | لا | `'active'` | — | CHECK ∈ `cohort_status` | نشطة/مغلقة/مؤرشفة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **تنبيه نمذجة:** ربط الدفعة بالمستوى مباشرةً هو **الافتراض المؤقت**؛ إن كانت الدفعة «فوج قبول» ينتقل بين المستويات فالعلاقة ستتغيّر (سؤال 3).
- UNIQUE إضافي: `(id, level_id)`.

### 2.7 `sections` — الشعب

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `cohort_id` | uuid | لا | — | FK → `cohorts.id` ON DELETE RESTRICT | — | الدفعة |
| `code` | text | لا | — | — | UNIQUE `(cohort_id, code)` | رمز الشعبة |
| `status` | text | لا | `'active'` | — | CHECK ∈ `record_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **لا تُدخل شعب تجريبية** (لا A/B ولا أرقام) — الجدول فارغ حتى اعتمادها.

### 2.8 `academic_years` — السنوات الأكاديمية

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `university_id` | uuid | لا | — | FK → `universities.id` ON DELETE RESTRICT | — | الجامعة (افتراض: لكل جامعة) |
| `label` | text | لا | — | — | UNIQUE `(university_id, label)` | التسمية |
| `start_date` | date | لا | — | — | CHECK `end_date >= start_date` | البداية |
| `end_date` | date | لا | — | — | — | النهاية |
| `status` | text | لا | `'planned'` | — | CHECK ∈ `academic_year_status` | مخطّطة/مفتوحة/مغلقة/مؤرشفة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **لا تواريخ مُخترعة** — تُدخل من المالك.

### 2.9 `semesters` — الفصول الدراسية

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `academic_year_id` | uuid | لا | — | FK → `academic_years.id` ON DELETE RESTRICT | — | السنة |
| `label` | text | لا | — | — | UNIQUE `(academic_year_id, label)` | التسمية |
| `start_date` | date | لا | — | — | CHECK `end_date >= start_date` | البداية |
| `end_date` | date | لا | — | — | — | النهاية |
| `status` | text | لا | `'planned'` | — | CHECK ∈ `semester_status` | الحالة |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- منع التداخل الزمني بين الفصول: قاعدة تُفرض بقيود/Trigger (انظر القيود في `03-erd.md`).

---

## 3. الطلاب والانتساب الأكاديمي

### 3.1 `student_enrollments` — الانتساب الأكاديمي التاريخي

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `student_id` | uuid | لا | — | FK → `students.id` (أو `profiles.id`) | — | الطالب |
| `major_id` | uuid | لا | — | FK → `majors.id` | — | التخصص |
| `level_id` | uuid | لا | — | FK → `levels.id` | — | المستوى |
| `cohort_id` | uuid | لا | — | FK → `cohorts.id` | — | الدفعة |
| `section_id` | uuid | نعم | null | FK → `sections.id` | — | الشعبة (اختيارية) |
| `start_date` | date | لا | — | — | — | بداية الانتساب |
| `end_date` | date | نعم | null | — | CHECK `end_date >= start_date` | نهايته (null = سارٍ) |
| `status` | text | لا | `'active'` | — | CHECK ∈ `enrollment_status` | حالة الانتساب |
| `reason` | text | نعم | null | — | طول ≤ 300 | سبب التغيير إن وُجد |
| `created_by` | uuid | لا | — | FK → `profiles.id` | — | المنفذ (من الخادم) |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

**قيود إلزامية:**
- **قيد النطاق المتسلسل:** `level_id` يتبع `major_id`، و`cohort_id` يتبع `level_id`، و`section_id` يتبع `cohort_id` (بمفاتيح مركّبة).
- **منع التعارض:** لا يوجد أكثر من انتساب `active` واحد للطالب في النطاق نفسه (فهرس فريد جزئي — انظر `03-erd.md`).
- **عدم الاستبدال الصامت:** الترقية/النقل تُغلق السجل السابق (`status`, `end_date`) وتُنشئ سجلاً جديداً.
- لا يستطيع العميل تعيين `student_id` أو `created_by` بنفسه (يُفرض خادمياً/RLS).

---

## 4. الأدوار والصلاحيات والتكليفات

### 4.1 `roles` — الأدوار

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `key` | text | لا | — | — | UNIQUE | `system_admin`/`university_admin`/`college_admin`/`delegate`/`student` |
| `name_ar` | text | لا | — | — | — | الاسم العربي |
| `description` | text | نعم | null | — | — | وصف |
| `is_system` | boolean | لا | `false` | — | — | دور نظامي محمي |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

### 4.2 `permissions` — الصلاحيات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `key` | text | لا | — | — | UNIQUE | مثل `academic.read`, `students.update`, `delegates.assign`… |
| `description` | text | نعم | null | — | — | وصف |

الصلاحيات المقترحة: `academic.read/create/update/archive`، `students.read/create/update/enrollment.manage`، `delegates.read/assign/revoke`، `roles.read/manage`، `audit.read`.

### 4.3 `role_permissions` — ربط الأدوار بالصلاحيات

| الحقل | النوع | Null | PK/FK | القيود |
| --- | --- | --- | --- | --- |
| `role_id` | uuid | لا | PK, FK → `roles.id` ON DELETE CASCADE | — |
| `permission_id` | uuid | لا | PK, FK → `permissions.id` ON DELETE CASCADE | — |

### 4.4 `role_assignments` — إسناد الأدوار

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `profile_id` | uuid | لا | — | FK → `profiles.id` ON DELETE CASCADE | — | المستخدم |
| `role_id` | uuid | لا | — | FK → `roles.id` ON DELETE RESTRICT | — | الدور |
| `university_id` | uuid | نعم | null | FK → `universities.id` | — | نطاق: جامعة |
| `college_id` | uuid | نعم | null | FK → `colleges.id` | — | نطاق: كلية |
| `department_id` | uuid | نعم | null | FK → `departments.id` | — | نطاق: قسم |
| `major_id` | uuid | نعم | null | FK → `majors.id` | — | نطاق: تخصص |
| `level_id` | uuid | نعم | null | FK → `levels.id` | — | نطاق: مستوى |
| `cohort_id` | uuid | نعم | null | FK → `cohorts.id` | — | نطاق: دفعة |
| `section_id` | uuid | نعم | null | FK → `sections.id` | — | نطاق: شعبة |
| `start_date` | date | نعم | null | — | — | بداية التكليف |
| `end_date` | date | نعم | null | — | CHECK `end_date >= start_date` | نهايته |
| `status` | text | لا | `'active'` | — | CHECK ∈ `assignment_status` | الحالة |
| `granted_by` | uuid | لا | — | FK → `profiles.id` | — | مانح الدور |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- **قيد النطاق:** يجب أن يشكّل النطاق سلسلة صحيحة (كل مستوى حاضر يقتضي وجود أصله)، ويُفرض بـ`CHECK`.
- **لا تصعيد ذاتي:** الكتابة عبر RPC خادمي فقط (RLS يمنع كتابة العميل).

### 4.5 `delegate_assignments` — تكليفات المندوبين

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | المعرف |
| `profile_id` | uuid | لا | — | FK → `profiles.id` | — | المندوب |
| `role_id` | uuid | لا | — | FK → `roles.id` | — | الدور (delegate) |
| `university_id` | uuid | لا | — | FK → `universities.id` | — | النطاق الأدنى |
| `college_id`/`department_id`/`major_id`/`level_id`/`cohort_id`/`section_id` | uuid | نعم | null | FKs | — | تفصيل النطاق |
| `start_date` | date | لا | — | — | — | البداية |
| `end_date` | date | نعم | null | — | CHECK `end_date >= start_date` | النهاية |
| `status` | text | لا | `'active'` | — | CHECK ∈ `assignment_status` | نشط/منتهٍ/ملغى/مؤرشف |
| `assigned_by` | uuid | لا | — | FK → `profiles.id` | — | من كُلّف |
| `created_at`/`updated_at` | timestamptz | لا | `now()` | — | — | — |

- يدعم **عدة مندوبين لنطاق واحد** و**عدة تكليفات لمندوب واحد**.
- إنهاء التكليف يُبقي السجل التاريخي (تغيير `status` لا حذف).

---

## 5. سجل التدقيق

### 5.1 `audit_logs` — سجل العمليات

| الحقل | النوع | Null | Default | PK/FK | القيود | الوصف |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | uuid | لا | `gen_random_uuid()` | PK | — | معرف العملية |
| `actor_profile_id` | uuid | نعم | null | FK → `profiles.id` | — | المنفذ الموثّق من الخادم |
| `action` | text | لا | — | — | — | نوع العملية |
| `entity_type` | text | لا | — | — | — | نوع السجل |
| `entity_id` | uuid | نعم | null | — | — | معرف السجل |
| `occurred_at` | timestamptz | لا | `now()` | — | — | وقت التنفيذ |
| `old_values` | jsonb | نعم | null | — | — | القيم السابقة (بلا أسرار) |
| `new_values` | jsonb | نعم | null | — | — | القيم الجديدة |
| `university_id` | uuid | نعم | null | FK → `universities.id` | — | النطاق المرتبط |

- **محمي:** لا `UPDATE`/`DELETE` لأدوار التطبيق (سياسة RLS + سحب الصلاحيات).
- لا تُسجَّل كلمات مرور أو رموز جلسات أو مفاتيح.

---

## 6. القيم المرجعية (Reference Values)

| المجموعة | القيم |
| --- | --- |
| `account_status` | `active`, `pending`, `suspended`, `disabled` |
| `record_status` | `active`, `inactive`, `archived` |
| `cohort_status` | `active`, `closed`, `archived` |
| `academic_year_status` / `semester_status` | `planned`, `open`, `closed`, `archived` |
| `enrollment_status` | `active`, `ended`, `transferred`, `graduated`, `withdrawn` |
| `assignment_status` | `active`, `ended`, `revoked`, `archived` |

> تُنفَّذ حالياً كقيود `CHECK` (قرار قابل للمراجعة — سؤال 8).

---

## 7. كيانات المرحلة الرابعة (تحليل فقط — لا تُنشأ الآن)

- `courses` (تعريف المقرر) — `curriculum_courses` (المقرر ضمن خطة تخصص) — `course_offerings` (طرح المقرر في سنة/فصل/مستوى/شعبة).
- `schedules`, `exams`, `announcements`, `announcement_targets`, `resources`.
- **ملاحظة:** تُصمَّم في المرحلة الرابعة وفق «الشعبة الأكاديمية مقابل شعبة التدريس» (سؤال 5).
