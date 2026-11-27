-- ============================================================
-- PART 13 -- FROM: 007_security_helpers.sql (chunk 2)
-- ============================================================
comment on function public.can_access_scope is
  'هل يغطي تكليف المستخدم النطاق المطلوب (أو أحد أسلافه)؟';

-- مغلّفات مريحة تُحلّ السلسلة الأكاديمية من المعرّف.
create or replace function public.can_access_university(p_university uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := p_university);
$$;

create or replace function public.can_access_college(p_college uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := c.university_id, p_college := c.id)
  from public.colleges c where c.id = p_college;
$$;

create or replace function public.can_access_major(p_major uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id)
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = p_major;
$$;

create or replace function public.can_access_level(p_level uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id, p_level := l.id)
  from public.levels l
    join public.majors m on m.id = l.major_id
    join public.colleges c on c.id = m.college_id
  where l.id = p_level;
$$;

create or replace function public.can_access_cohort(p_cohort uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id,
    p_level := l.id, p_cohort := co.id)
  from public.cohorts co
    join public.levels l on l.id = co.level_id
    join public.majors m on m.id = l.major_id
    join public.colleges c on c.id = m.college_id
  where co.id = p_cohort;
$$;

-- هل يملك المستخدم الوصول إلى بيانات هذا الطالب؟ (نفسه، أو نطاق انتسابه السارٍ، أو مدير نظام)
create or replace function public.can_access_student(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_student = auth.uid()
    or public.is_system_admin()
    or exists (
      select 1
      from public.student_enrollments e
      join public.levels l on l.id = e.level_id
      join public.majors m on m.id = e.major_id
      join public.colleges c on c.id = m.college_id
      where e.student_id = p_student
        and e.status = 'active'
        and public.can_access_scope(
          p_university := c.university_id, p_college := m.college_id,
          p_major := m.id, p_level := l.id, p_cohort := e.cohort_id)
    );
$$;
comment on function public.can_access_student(uuid) is
  'هل يحق للمستخدم قراءة بيانات الطالب (نفسه أو ضمن نطاق تكليفه)؟';

-- ============================ RPC: إسناد دور ============================
-- إسناد الأدوار الإدارية يتطلب مدير نظام (منع التصعيد الذاتي).
create or replace function public.assign_role(
  p_profile_id    uuid,
  p_role_key      text,
  p_university_id uuid default null,
  p_college_id    uuid default null,
  p_major_id      uuid default null,
  p_level_id      uuid default null,
  p_cohort_id     uuid default null,
  p_start_date    date default current_date,
  p_end_date      date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_id uuid;
  v_id      uuid;
begin
  if not public.is_system_admin() then
    raise exception 'غير مصرّح: إسناد الأدوار يتطلب صلاحية مدير النظام.' using errcode = '42501';
  end if;

  select id into v_role_id from public.roles where key = p_role_key;
  if v_role_id is null then
    raise exception 'دور غير معروف: %', p_role_key using errcode = '22023';
  end if;

  insert into public.role_assignments (
    profile_id, role_id, university_id, college_id, major_id, level_id, cohort_id,
    start_date, end_date, granted_by
  ) values (
    p_profile_id, v_role_id, p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id,
    p_start_date, p_end_date, auth.uid()
  ) returning id into v_id;

  perform public.write_audit_log(
    'role.assign', 'role_assignment', v_id, null,
    jsonb_build_object('role_key', p_role_key, 'profile_id', p_profile_id),
    p_university_id
  );
  return v_id;
end;
$$;
