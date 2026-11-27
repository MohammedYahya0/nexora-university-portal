# المرحلة الثانية — سياسات RLS وحماية التخزين

> **الحالة الراهنة (2026-11-22):** نُفِّذ وتحقَّق منه — شُغّلت سياسات RLS وStorage
> واختباراتها على Supabase Cloud (88/88 ثم 494/494؛ انظر
> `docs/phase-2/07-test-report.md` و`docs/qa/QA-RESULTS.md`). ما يلي لقطة تصميمية
> أُضيفت قبل التنفيذ.
> **المراجع التنفيذية:** `supabase/migrations/007_security_helpers.sql`،
> `008_enable_rls_and_policies.sql`، `009_storage_policies.sql`.

---

## 1. المبادئ

1. **RLS مفعّل على كل جدول** يحتوي بيانات خاصة أو متعددة المستأجرين.
2. **Least Privilege:** أقل صلاحية ممكنة، ورفض افتراضي.
3. **لا `USING (true)`** على أي بيانات خاصة.
4. **لا سياسة `DELETE`** في أي مكان — الأرشفة المنطقية فقط.
5. **الكتابة الحساسة عبر RPC** (`SECURITY DEFINER` + `search_path` ثابت) لا من العميل.
6. **منع خلط النطاقات** على مستوى PostgreSQL بمفاتيح مركّبة، لا على مستوى الواجهة.

---

## 2. الدوال المساعدة (SECURITY DEFINER)

| الدالة | الغرض |
| --- | --- |
| `current_profile_id()` | `auth.uid()` الحالي |
| `is_system_admin()` | هل المستخدم مدير نظام بدور سارٍ؟ |
| `has_permission(key)` | هل يملك صلاحية عبر أي دور سارٍ (بما يشمل المندوبين)؟ |
| `can_access_scope(...)` | هل يغطي تكليفه النطاق المطلوب؟ |
| `can_access_university/college/major/level/cohort/...` | مغلّفات تُحلّ السلسلة من المعرّف |
| `can_access_student(uuid)` | نفسه / نطاق انتسابه السارٍ / مدير نظام |
| `storage_university_id(name)` | استخراج معرّف الجامعة من مسار ملف |
| `write_audit_log(...)` | كتابة عملية في سجل التدقيق (المنفّذ من `auth.uid()`) |

كل الدوال تعمل بـ`security definer` و`set search_path = ''` لمنع اختطاف المسار.

---

## 3. سياسات RLS لكل جدول

### الهيكل الأكاديمي

| الجدول | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `universities` | `system_admin` أو `can_access_university(id)` | `system_admin` | `system_admin` | ❌ |
| `colleges` | `can_access_college(id)` | `academic.create` + `can_access_university` | `academic.update` + `can_access_college` | ❌ |
| `departments` | `can_access_college(college_id)` | `academic.create` + نطاق | `academic.update` + نطاق | ❌ |
| `majors` | `can_access_major(id)` | `academic.create` + `can_access_college` | `academic.update` + `can_access_major` | ❌ |
| `levels` | `can_access_level(id)` | `academic.create` + `can_access_major` | `academic.update` + نطاق | ❌ |
| `cohorts` | `can_access_cohort(id)` | `academic.create` + `can_access_level` | `academic.update` + نطاق | ❌ |
| `sections` | `can_access_cohort(cohort_id)` | `academic.create` + نطاق | `academic.update` + نطاق | ❌ |
| `academic_years` | `can_access_university(university_id)` | `academic.create` + نطاق | `academic.update` + نطاق | ❌ |
| `semesters` | `can_access_academic_year(academic_year_id)` | `academic.create` + نطاق | `academic.update` + نطاق | ❌ |

### الهوية والطلاب

| الجدول | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `profiles` | نفسه / `can_access_student(id)` / `system_admin` | ❌ (Trigger فقط) | صاحب الملف أو `system_admin` (تغيير الحالة محمي بـTrigger) | ❌ |
| `students` | نفسه / `can_access_student(id)` / `system_admin` | ❌ (عبر RPC/خادم) | `students.update` + نطاق | ❌ |
| `student_enrollments` | `can_access_student(student_id)` | ❌ عبر RPC | ❌ عبر RPC | ❌ |

### الأدوار والتدقيق

| الجدول | SELECT | الكتابة | DELETE |
| --- | --- | --- | --- |
| `roles` / `permissions` / `role_permissions` | أي مستخدم مصادق (كتالوج) | ❌ (بيانات نظام/Seed) | ❌ |
| `role_assignments` | نفسه / نطاق / `system_admin` | ❌ عبر `assign_role` | ❌ |
| `delegate_assignments` | نفسه / نطاق / `system_admin` | ❌ عبر `assign_delegate`/`revoke_delegate` | ❌ |
| `audit_logs` | `system_admin` أو `audit.read` | ❌ عبر `write_audit_log` | ❌ |

> **ملاحظة:** `role_assignments` و`delegate_assignments` و`student_enrollments`
> **لا تملك أي سياسة كتابة**؛ أي محاولة `INSERT/UPDATE/DELETE` مباشرة من العميل
> تُرفض بـ`42501`.

---

## 4. الإجراءات (RPC) الآمنة

| الإجراء | الشرط | الأثر |
| --- | --- | --- |
| `assign_role(...)` | `is_system_admin()` | يُنشئ `role_assignment` + يسجّل التدقيق |
| `assign_delegate(...)` | `system_admin` أو (`delegates.assign` + نطاق مغطّى) | يُنشئ `delegate_assignment` + تدقيق |
| `revoke_delegate(id)` | `system_admin` أو (`delegates.revoke` + نطاق) | ينهي التكليف (لا حذف) + تدقيق |
| `set_student_enrollment(...)` | `system_admin` أو (`students.enrollment.manage` + نطاق) | يُغلق الانتساب السارٍ ويُنشئ جديداً + تدقيق |
| `write_audit_log(...)` | يُستدعى من الإجراءات | كتابة سجل التدقيق |

---

## 5. حماية Supabase Storage

### الحاويات

| الحاوية | خاصة؟ | حد الحجم | اصطلاح المسار |
| --- | :-: | --- | --- |
| `avatars` | ✅ | 2 MB | `<profile_id>/<filename>` |
| `academic-files` | ✅ | 50 MB | `<university_id>/...` |

### السياسات

| الحاوية | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `avatars` | صاحب المجلد (`foldername[1] = auth.uid()`) | نفسه | نفسه | نفسه |
| `academic-files` | `can_access_university(مسار[1])` | `academic.create` + نطاق | `academic.update` + نطاق | ❌ |

- **معرفة المسار لا تتجاوز الصلاحيات:** سياسة `academic-files` تتحقق من نطاق
  الجامعة المذكورة في أول مجلد، فلا تكفي معرفة المسار الدقيق للوصول.
- الملفات الأكاديمية **تُؤرشف ولا تُحذف** (لا سياسة DELETE).

---

## 6. ما لم يُتحقَّق منه بعد

- لم تُشغَّل الترحيلات على أي قاعدة بيانات.
- لم تُنفَّذ اختبارات RLS/Storage الفعلية (انظر `07-test-report.md`).
- يُرجَّح ضبط تفاصيل عند أول تشغيل (مثل توقيع `storage.foldername` وأذونات
  الجداول الافتراضية في Supabase).
