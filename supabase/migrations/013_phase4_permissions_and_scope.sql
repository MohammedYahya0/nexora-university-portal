-- =============================================================================
-- 013_phase4_permissions_and_scope.sql
-- المرحلة الرابعة — المرحلة الفرعية B: صلاحيات المحتوى + دوال النطاق العامة.
--
-- المبدأ:
-- - صلاحيات ذرّية جديدة بأقل امتياز، تُمنح وفق المصفوفة المعتمدة (03-security-and-rls.md).
-- - دوال نطاق عامة (SECURITY DEFINER, search_path='') تعمل كأساس لكل سياسات RLS
--   في الترحيلات 014–018، وتتجنّب تكرار الاستعلامات ومنع recursion في RLS.
-- - الاتجاهان موثّقان بوضوح:
--     * scope_covers    = اتجاه الكتابة: التكليف يغطّي المورد (بُعد تكليف فارغ = كل القيم).
--     * scope_intersects = اتجاه القراءة: التكليف متقاطع مع المورد (يكفي تطابق بُعد واحد
--       مشترك؛ البُعد الفارغ في أي الطرفين يعني «يشمل»).
-- - لا كتابة مباشرة على جداول النطاق/الأدوار (كما في المرحلتين السابقتين).
--
-- idempotent: إعادة التشغيل لا تُنشئ تكراراً ولا تُغيّر النتيجة.
-- =============================================================================

-- ============================ 1) الصلاحيات الجديدة ============================
insert into public.permissions (key, description) values
  ('courses.read',        'قراءة المقررات والطرح.'),
  ('courses.manage',      'إدارة المقررات والطرح والربط الأكاديمي.'),
  ('schedules.read',      'قراءة الجداول والمحاضرات.'),
  ('schedules.manage',    'إدارة الجداول والمحاضرات.'),
  ('announcements.read',  'قراءة الإعلانات.'),
  ('announcements.manage','إنشاء وتعديل الإعلانات.'),
  ('announcements.publish','نشر وأرشفة الإعلانات.'),
  ('library.read',        'قراءة مواد المكتبة.'),
  ('library.manage',      'رفع وإدارة مواد المكتبة.'),
  ('exams.read',          'قراءة الاختبارات.'),
  ('exams.manage',        'إدارة الاختبارات.'),
  ('calendar.read',       'قراءة التقويم الأكاديمي.'),
  ('calendar.manage',     'إدارة أحداث التقويم.'),
  ('calendar.publish',    'نشر أحداث التقويم.')
on conflict (key) do update
  set description = excluded.description;

-- ============================ 2) مصفوفة الأدوار × الصلاحيات ============================
-- مدير النظام/الجامعة/الكلية: كل صلاحيات المحتوى الجديدة.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in (
  'courses.read','courses.manage','schedules.read','schedules.manage',
  'announcements.read','announcements.manage','announcements.publish',
  'library.read','library.manage','exams.read','exams.manage',
  'calendar.read','calendar.manage','calendar.publish')
where r.key in ('system_admin', 'university_admin', 'college_admin')
on conflict do nothing;

-- المندوب: صلاحيات الإدارة أيضاً، لكن RLS يقيّده بنطاق تكليفه الساري (قرار المالك د2).
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in (
  'courses.read','courses.manage','schedules.read','schedules.manage',
  'announcements.read','announcements.manage','announcements.publish',
  'library.read','library.manage','exams.read','exams.manage',
  'calendar.read','calendar.manage','calendar.publish')
where r.key = 'delegate'
on conflict do nothing;

-- الطالب: قراءة فقط (البوابات)، وRLS يقيّده بانتسابه.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.key in (
  'courses.read','schedules.read','announcements.read',
  'library.read','exams.read','calendar.read')
where r.key = 'student'
on conflict do nothing;

-- ============================ 3) دوال النطاق العامة ============================
-- scope_covers: هل يغطّي تكليف المستخدم المورد؟ (اتجاه الكتابة)
create or replace function public.scope_covers(
  p_university uuid default null,
  p_college    uuid default null,
  p_department uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null,
  p_section    uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.role_assignments ra
    where ra.profile_id = auth.uid()
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
      and (p_university is null or ra.university_id = p_university)
      and (ra.college_id    is null or ra.college_id    = p_college)
      and (ra.department_id is null or ra.department_id = p_department)
      and (ra.major_id      is null or ra.major_id      = p_major)
      and (ra.level_id      is null or ra.level_id      = p_level)
      and (ra.cohort_id     is null or ra.cohort_id     = p_cohort)
      and (ra.section_id    is null or ra.section_id    = p_section)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id    is null or da.college_id    = p_college)
      and (da.department_id is null or da.department_id = p_department)
      and (da.major_id      is null or da.major_id      = p_major)
      and (da.level_id      is null or da.level_id      = p_level)
      and (da.cohort_id     is null or da.cohort_id     = p_cohort)
      and (da.section_id    is null or da.section_id    = p_section)
  );
$$;
comment on function public.scope_covers(uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'اتجاه الكتابة: هل يغطّي تكليف المستخدم الساري المورد المطلوب (بُعد تكليف فارغ = كل القيم)؟';

-- scope_intersects: هل يتقاطع تكليف المستخدم مع نطاق المورد؟ (اتجاه القراءة)
create or replace function public.scope_intersects(
  p_university uuid default null,
  p_college    uuid default null,
  p_department uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null,
  p_section    uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.role_assignments ra
    where ra.profile_id = auth.uid()
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
      and (p_university is null or ra.university_id = p_university)
      and (ra.college_id    is null or p_college    is null or ra.college_id    = p_college)
      and (ra.department_id is null or p_department is null or ra.department_id = p_department)
      and (ra.major_id      is null or p_major      is null or ra.major_id      = p_major)
      and (ra.level_id      is null or p_level      is null or ra.level_id      = p_level)
      and (ra.cohort_id     is null or p_cohort     is null or ra.cohort_id     = p_cohort)
      and (ra.section_id    is null or p_section    is null or ra.section_id    = p_section)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id    is null or p_college    is null or da.college_id    = p_college)
      and (da.department_id is null or p_department is null or da.department_id = p_department)
      and (da.major_id      is null or p_major      is null or da.major_id      = p_major)
      and (da.level_id      is null or p_level      is null or da.level_id      = p_level)
      and (da.cohort_id     is null or p_cohort     is null or da.cohort_id     = p_cohort)
      and (da.section_id    is null or p_section    is null or da.section_id    = p_section)
  );
$$;
comment on function public.scope_intersects(uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'اتجاه القراءة: هل يتقاطع تكليف المستخدم الساري مع نطاق المورد (البُعد الفارغ في أي الطرفين يشمل)؟';

-- is_in_university: هل ينتمي المستخدم (إداري/مندوب/طالب) لهذه الجامعة؟
create or replace function public.is_in_university(p_university uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin()
    or exists (
      select 1 from public.role_assignments ra
      where ra.profile_id = auth.uid()
        and ra.status = 'active'
        and (ra.start_date is null or ra.start_date <= current_date)
        and (ra.end_date is null or ra.end_date >= current_date)
        and ra.university_id = p_university
    )
    or exists (
      select 1 from public.delegate_assignments da
      where da.profile_id = auth.uid()
        and da.status = 'active'
        and da.start_date <= current_date
        and (da.end_date is null or da.end_date >= current_date)
        and da.university_id = p_university
    )
    or exists (
      select 1
      from public.student_enrollments e
      join public.majors m on m.id = e.major_id
      join public.colleges c on c.id = m.college_id
      where e.student_id = auth.uid()
        and e.status = 'active'
        and c.university_id = p_university
    );
$$;
comment on function public.is_in_university(uuid) is
  'هل ينتمي المستخدم الحالي (إداري/مندوب/طالب منتسب) إلى الجامعة المحددة؟';

-- student_matches_scope: هل يقع انتساب الطالب الساري ضمن النطاق المطلوب؟
create or replace function public.student_matches_scope(
  p_university uuid default null,
  p_college    uuid default null,
  p_department uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null,
  p_section    uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.student_enrollments e
    join public.majors m on m.id = e.major_id
    join public.colleges c on c.id = m.college_id
    where e.student_id = auth.uid()
      and e.status = 'active'
      and (p_university is null or c.university_id = p_university)
      and (p_college    is null or m.college_id   = p_college)
      and (p_department is null or m.department_id = p_department)
      and (p_major      is null or e.major_id      = p_major)
      and (p_level      is null or e.level_id      = p_level)
      and (p_cohort     is null or e.cohort_id     = p_cohort)
      and (p_section    is null or e.section_id    = p_section)
  );
$$;
comment on function public.student_matches_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'هل يقع انتساب الطالب الحالي الساري ضمن النطاق المطلوب؟ (للاستهداف وقراءة محتوى الطالب).';

-- ============================ 4) منح الدوال ============================
-- دوال RLS يجب أن تبقى قابلة للتنفيذ من authenticated (سياسات RLS تُنفَّذ بهويته).
-- نُلغي منح Supabase الافتراضي لـanon/public صراحةً.
revoke all on function public.scope_covers(uuid, uuid, uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.scope_intersects(uuid, uuid, uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.is_in_university(uuid) from public, anon, authenticated;
revoke all on function public.student_matches_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

grant execute on function public.scope_covers(uuid, uuid, uuid, uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.scope_intersects(uuid, uuid, uuid, uuid, uuid, uuid, uuid) to authenticated;
grant execute on function public.is_in_university(uuid) to authenticated;
grant execute on function public.student_matches_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid) to authenticated;
