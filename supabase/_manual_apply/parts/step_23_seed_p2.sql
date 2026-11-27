-- ============================================================
-- PART 23 -- FROM: seed.sql (chunk 2)
-- ============================================================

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
