-- =============================================================================
-- supabase/seed.sql
-- المرحلة الثانية — بيانات التأسيس (Seed).
-- المبادئ:
--   * idempotent: إعادة التشغيل لا تُنشئ تكراراً (on conflict ...).
--   * لا بيانات أكاديمية مُخترعة: لا أقسام، ولا شعب، ولا طلاب، ولا مندوبون،
--     ولا سنوات/فصول أكاديمية (التواريخ تُدخل من المالك).
--   * الأسماء المؤقتة الموسومة أدناه قابلة للتعديل من المالك دون ترحيل.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ 1) الأدوار ============================
insert into public.roles (key, name_ar, description, is_system)
values
  ('system_admin',     'مدير النظام',   'صلاحية كاملة على المنصة.',                 true),
  ('university_admin', 'مدير جامعة',    'إدارة نطاق جامعة كاملة.',                  true),
  ('college_admin',    'مسؤول كلية',    'إدارة نطاق كلية.',                         true),
  ('delegate',         'مندوب',         'وصول محدود ضمن نطاق تكليف محدد.',          true),
  ('student',          'طالب',          'وصول لبياناته الأكاديمية فقط.',            true)
on conflict (key) do update
  set name_ar = excluded.name_ar,
      description = excluded.description,
      is_system = excluded.is_system;

-- ============================ 2) الصلاحيات ============================
insert into public.permissions (key, description)
values
  ('academic.read',                'قراءة الهيكل الأكاديمي.'),
  ('academic.create',              'إنشاء عناصر الهيكل الأكاديمي.'),
  ('academic.update',              'تعديل عناصر الهيكل الأكاديمي.'),
  ('academic.archive',             'أرشفة عناصر الهيكل الأكاديمي.'),
  ('students.read',                'قراءة بيانات الطلاب.'),
  ('students.create',              'إضافة طلاب.'),
  ('students.update',              'تعديل بيانات الطلاب.'),
  ('students.enrollment.manage',   'إدارة الانتساب الأكاديمي (ترقية/نقل).'),
  ('delegates.read',               'قراءة تكليفات المندوبين.'),
  ('delegates.assign',             'تعيين مندوبين.'),
  ('delegates.revoke',             'إنهاء تكليف مندوبين.'),
  ('roles.read',                   'قراءة الأدوار والصلاحيات.'),
  ('roles.manage',                 'إدارة الأدوار والصلاحيات.'),
  ('audit.read',                   'قراءة سجل التدقيق.')
on conflict (key) do update
  set description = excluded.description;

-- ============================ 3) مصفوفة الأدوار × الصلاحيات ============================
-- مدير النظام: كل الصلاحيات.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r cross join public.permissions p
where r.key = 'system_admin'
on conflict do nothing;

-- مدير الجامعة: كل شيء عدا إدارة الأدوار النظامية (roles.manage).
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p
  on p.key in (
    'academic.read','academic.create','academic.update','academic.archive',
    'students.read','students.create','students.update','students.enrollment.manage',
    'delegates.read','delegates.assign','delegates.revoke',
    'roles.read','audit.read'
  )
where r.key = 'university_admin'
on conflict do nothing;

-- مسؤول الكلية: نطاق أضيق (بلا أرشفة ولا إدارة أدوار نظامية).
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p
  on p.key in (
    'academic.read','academic.create','academic.update',
    'students.read','students.update','students.enrollment.manage',
    'delegates.read','delegates.assign',
    'roles.read'
  )
where r.key = 'college_admin'
on conflict do nothing;

-- المندوب: قراءة فقط ضمن نطاقه.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in ('academic.read','students.read')
where r.key = 'delegate'
on conflict do nothing;

-- الطالب: قراءة بياناته فقط.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in ('academic.read','students.read')
where r.key = 'student'
on conflict do nothing;

-- ============================ 4) الجامعة ============================
-- ⚠️ الرمز 'SABA' رمز تقني مؤقت (الحقل إلزامي فريد) وقابل للتعديل من المالك.
insert into public.universities (name, code)
values ('جامعة إقليم سبأ', 'SABA')
on conflict (name) do update set code = excluded.code;

-- ============================ 5) الكلية ============================
-- ⚠️ الرمز 'AF' رمز تقني مؤقت.
insert into public.colleges (university_id, name, code)
select u.id, 'كلية العلوم الإدارية والمالية', 'AF'
from public.universities u
where u.name = 'جامعة إقليم سبأ'
on conflict (university_id, name) do update set code = excluded.code;

-- ============================ 6) التخصص ============================
-- ⚠️ الرمز 'FIN' رمز تقني مؤقت. لا قسم مرتبط (الأقسام اختيارية وتُدخل لاحقاً).
insert into public.majors (college_id, name, code)
select c.id, 'علوم مالية ومصرفية', 'FIN'
from public.colleges c
join public.universities u on u.id = c.university_id
where u.name = 'جامعة إقليم سبأ'
  and c.name = 'كلية العلوم الإدارية والمالية'
on conflict (college_id, name) do update set code = excluded.code;

-- ============================ 7) المستويات (1..4) ============================
-- ⚠️ أسماء المستويات مؤقتة (قرار المالك المعلّق) وقابلة للتعديل.
insert into public.levels (major_id, ordinal, name)
select m.id, v.ordinal, v.name
from public.majors m
join public.colleges c on c.id = m.college_id
join public.universities u on u.id = c.university_id
cross join (values
  (1, 'المستوى الأول'),
  (2, 'المستوى الثاني'),
  (3, 'المستوى الثالث'),
  (4, 'المستوى الرابع')
) as v(ordinal, name)
where u.name = 'جامعة إقليم سبأ'
  and m.name = 'علوم مالية ومصرفية'
on conflict (major_id, ordinal) do update set name = excluded.name;

-- ============================ 8) الدفعات (دفعة لكل مستوى) ============================
-- القرار المعتمد: دفعة واحدة لكل مستوى مبدئياً.
-- ⚠️ اسم الدفعة تسمية مؤقتة مشتقة من اسم المستوى، تُعدّل من المالك.
insert into public.cohorts (level_id, name)
select l.id, 'دفعة ' || l.name
from public.levels l
join public.majors m on m.id = l.major_id
join public.colleges c on c.id = m.college_id
join public.universities u on u.id = c.university_id
where u.name = 'جامعة إقليم سبأ'
  and m.name = 'علوم مالية ومصرفية'
on conflict (level_id, name) do nothing;

-- =============================================================================
-- لا بيانات لهذه الجداول (مقصود):
--   departments, sections            → لم تُحسم أسماؤها من المالك.
--   academic_years, semesters        → لا تواريخ مُخترعة.
--   students, student_enrollments    → لا طلاب مُخترعون.
--   role_assignments, delegate_assignments → تُنشأ عند وجود مستخدمين حقيقيين.
--   audit_logs                       → يُكتب تلقائياً عند تنفيذ العمليات.
-- =============================================================================
