-- ============================================================
-- PART 22 -- FROM: seed.sql (chunk 1)
-- ============================================================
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
