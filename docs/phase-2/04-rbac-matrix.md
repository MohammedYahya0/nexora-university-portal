# المرحلة الثانية — مصفوفة الأدوار والصلاحيات والنطاق

> **الحالة الراهنة (2026-11-22):** نُفِّذ وتحقَّق منه — شُغّلت الاختبارات على
> Supabase Cloud (88/88 في المرحلة الثانية، ثم 494/494 لاحقاً؛ انظر
> `docs/phase-2/07-test-report.md` و`docs/qa/QA-RESULTS.md`). ما يلي لقطة تصميمية
> أُضيفت قبل التنفيذ.
> **المرجع التنفيذي:** `supabase/seed.sql` (الأدوار والصلاحيات) و
> `supabase/migrations/007_security_helpers.sql` (الدوال) و`008_enable_rls_and_policies.sql` (السياسات).

---

## 1. الأدوار

| المفتاح (`key`) | الاسم العربي | `is_system` | النطاق المتوقع |
| --- | --- | --- | --- |
| `system_admin` | مدير النظام | ✅ | المنصة كاملة |
| `university_admin` | مدير جامعة | ✅ | جامعة واحدة |
| `college_admin` | مسؤول كلية | ✅ | كلية (أو أضيق) |
| `delegate` | مندوب | ✅ | نطاق محدد (كلية/تخصص/مستوى/دفعة/شعبة) |
| `student` | طالب | ✅ | بياناته فقط |

> الأدوار النظامية محمية بـ`is_system = true`. إسناد الأدوار يتم حصراً عبر RPC
> `public.assign_role` بصلاحية `system_admin`.

---

## 2. الصلاحيات الذرّية

| المفتاح | الوصف |
| --- | --- |
| `academic.read` | قراءة الهيكل الأكاديمي |
| `academic.create` | إنشاء عناصر الهيكل الأكاديمي |
| `academic.update` | تعديل عناصر الهيكل الأكاديمي |
| `academic.archive` | أرشفة عناصر الهيكل الأكاديمي |
| `students.read` | قراءة بيانات الطلاب |
| `students.create` | إضافة طلاب |
| `students.update` | تعديل بيانات الطلاب |
| `students.enrollment.manage` | إدارة الانتساب الأكاديمي (ترقية/نقل) |
| `delegates.read` | قراءة تكليفات المندوبين |
| `delegates.assign` | تعيين مندوبين |
| `delegates.revoke` | إنهاء تكليف مندوبين |
| `roles.read` | قراءة الأدوار والصلاحيات |
| `roles.manage` | إدارة الأدوار والصلاحيات |
| `audit.read` | قراءة سجل التدقيق |

---

## 3. مصفوفة الأدوار × الصلاحيات

| الصلاحية | system_admin | university_admin | college_admin | delegate | student |
| --- | :-: | :-: | :-: | :-: | :-: |
| `academic.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `academic.create` | ✅ | ✅ | ✅ | — | — |
| `academic.update` | ✅ | ✅ | ✅ | — | — |
| `academic.archive` | ✅ | ✅ | — | — | — |
| `students.read` | ✅ | ✅ | ✅ | ✅ | ✅ |
| `students.create` | ✅ | ✅ | — | — | — |
| `students.update` | ✅ | ✅ | ✅ | — | — |
| `students.enrollment.manage` | ✅ | ✅ | ✅ | — | — |
| `delegates.read` | ✅ | ✅ | ✅ | — | — |
| `delegates.assign` | ✅ | ✅ | ✅ | — | — |
| `delegates.revoke` | ✅ | ✅ | — | — | — |
| `roles.read` | ✅ | ✅ | ✅ | — | — |
| `roles.manage` | ✅ | — | — | — | — |
| `audit.read` | ✅ | ✅ | — | — | — |

> هذه المصفوفة مطابقة تماماً لـ`role_permissions` في `supabase/seed.sql`،
> ومرآتها في الكود: `src/lib/permissions/catalog.ts`.

---

## 4. دلالات النطاق (Scope)

- النطاق يُعبَّر عنه بأعمدة FK اختيارية في `role_assignments` و`delegate_assignments`:
  `university_id → college_id → department_id / major_id → level_id → cohort_id → section_id`.
- **السلسلة متصلة إلزامياً:** كل بُعد حاضر يقتضي وجود أصله (قيد `*_scope_chain_chk`).
- **التكليف الأوسع يغطي الأضيق:** تكليف على `university_id` يغطي كل كلياتها؛
  وتكليف على `college_id` لا يغطي جامعة أخرى.
- دالة `public.can_access_scope(...)` تطابق منطق «كل بُعد محدّد في التكليف يجب أن
  يطابق الطلب».

### أمثلة

| التكليف | يصل إلى | لا يصل إلى |
| --- | --- | --- |
| `system_admin` | كل شيء | — |
| `university_admin` @ جامعة أ | كل كليات/تخصصات/طلاب جامعة أ | أي سجل في جامعة ب |
| `college_admin` @ كلية أ | تخصصات/مستويات/طلاب كلية أ | كلية أخرى أو جامعة أخرى |
| `delegate` @ كلية أ (سارٍ) | قراءة طلاب كلية أ | التعديل، أو أي كلية أخرى |
| `delegate` منتهي التكليف | — | كل شيء |
| `student` | ملفه وانتسابه فقط | أي طالب آخر |

---

## 5. ربط الصلاحيات بالسياسات (RLS)

| الجدول | القراءة (SELECT) | الكتابة (INSERT/UPDATE) | الحذف |
| --- | --- | --- | --- |
| `universities` | `system_admin` أو نطاق الجامعة | `system_admin` فقط | ❌ ممنوع |
| `colleges`/`departments`/`majors`/`levels`/`cohorts`/`sections` | نطاق الأب | `academic.create/update` + نطاق | ❌ ممنوع |
| `academic_years`/`semesters` | نطاق الجامعة | `academic.create/update` + نطاق | ❌ ممنوع |
| `profiles` | نفسه / نطاق الطالب / `system_admin` | صاحب الملف (الاسم فقط) | ❌ ممنوع |
| `students` | نفسه / نطاق / `system_admin` | `students.update` + نطاق | ❌ ممنوع |
| `roles`/`permissions`/`role_permissions` | أي مستخدم مصادق (كتالوج عام) | — (بيانات نظام) | ❌ ممنوع |
| `role_assignments` | نفسه / نطاق / `system_admin` | ❌ عبر RPC `assign_role` فقط | ❌ ممنوع |
| `delegate_assignments` | نفسه / نطاق / `system_admin` | ❌ عبر RPC `assign_delegate`/`revoke_delegate` | ❌ ممنوع |
| `student_enrollments` | `can_access_student` | ❌ عبر RPC `set_student_enrollment` | ❌ ممنوع |
| `audit_logs` | `system_admin` أو `audit.read` | ❌ عبر `write_audit_log` فقط | ❌ ممنوع |

> **قاعدة عامة:** لا توجد أي سياسة `DELETE` على أي جدول. الأرشفة المنطقية عبر
> `status` بدل الحذف النهائي للسجلات ذات التاريخ.

---

## 6. منع التصعيد الذاتي

- لا يملك العميل صلاحية كتابة على `role_assignments`/`delegate_assignments`/
  `student_enrollments` (لا سياسات INSERT/UPDATE/DELETE).
- `assign_role` ترفض أي منفّذ ليس `system_admin` (`42501`).
- `assign_delegate`/`revoke_delegate` تتطلبان صلاحية + نطاقاً مغطّى.
- Trigger `guard_profile_status` يمنع تغيير `profiles.status` من غير المخوّلين.
