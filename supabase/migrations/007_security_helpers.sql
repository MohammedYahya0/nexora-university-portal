-- =============================================================================
-- 007_security_helpers.sql
-- المرحلة الثانية — دوال الأمان والصلاحيات وإجراءات RPC الآمنة.
-- كل الدوال هنا SECURITY DEFINER مع search_path ثابت، وتتحقق من هوية المنفذ.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ هوية المستخدم ============================
create or replace function public.current_profile_id()
returns uuid
language sql
stable
as $$
  select auth.uid();
$$;
comment on function public.current_profile_id() is 'معرّف المستخدم الحالي من الجلسة.';

-- ============================ مدير النظام ============================
create or replace function public.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.role_assignments ra
    join public.roles r on r.id = ra.role_id
    where ra.profile_id = auth.uid()
      and r.key = 'system_admin'
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
  );
$$;
comment on function public.is_system_admin() is 'هل المستخدم الحالي مدير نظام بدور سارٍ؟';

-- ============================ فحص الصلاحية ============================
create or replace function public.has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from public.role_assignments ra
      join public.role_permissions rp on rp.role_id = ra.role_id
      join public.permissions p on p.id = rp.permission_id
      where ra.profile_id = auth.uid()
        and ra.status = 'active'
        and (ra.start_date is null or ra.start_date <= current_date)
        and (ra.end_date is null or ra.end_date >= current_date)
        and p.key = p_key
    )
    or exists (
      select 1
      from public.delegate_assignments da
      join public.role_permissions rp on rp.role_id = da.role_id
      join public.permissions p on p.id = rp.permission_id
      where da.profile_id = auth.uid()
        and da.status = 'active'
        and da.start_date <= current_date
        and (da.end_date is null or da.end_date >= current_date)
        and p.key = p_key
    );
$$;
comment on function public.has_permission(text) is
  'هل يملك المستخدم الصلاحية عبر أي دور سارٍ (بما يشمل تكليفات المندوبين)؟';

-- ============================ فحص النطاق ============================
-- يعيد true إذا كان للمستخدم تكليف سارٍ نطاقه هو النطاق المطلوب أو أحد أسلافه.
create or replace function public.can_access_scope(
  p_university uuid default null,
  p_college    uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null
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
      and (ra.college_id is null or ra.college_id = p_college)
      and (ra.major_id  is null or ra.major_id  = p_major)
      and (ra.level_id  is null or ra.level_id  = p_level)
      and (ra.cohort_id is null or ra.cohort_id = p_cohort)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id is null or da.college_id = p_college)
      and (da.major_id  is null or da.major_id  = p_major)
      and (da.level_id  is null or da.level_id  = p_level)
      and (da.cohort_id is null or da.cohort_id = p_cohort)
  );
$$;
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

-- ============================ RPC: تعيين مندوب ============================
create or replace function public.assign_delegate(
  p_profile_id    uuid,
  p_university_id uuid,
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
  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.assign')
      and public.can_access_scope(p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id)
    )
  ) then
    raise exception 'غير مصرّح: تعيين مندوب خارج نطاقك أو بدون صلاحية.' using errcode = '42501';
  end if;

  select id into v_role_id from public.roles where key = 'delegate';
  if v_role_id is null then
    raise exception 'دور المندوب غير معرّف.' using errcode = '22023';
  end if;

  insert into public.delegate_assignments (
    profile_id, role_id, university_id, college_id, major_id, level_id, cohort_id,
    start_date, end_date, assigned_by
  ) values (
    p_profile_id, v_role_id, p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id,
    p_start_date, p_end_date, auth.uid()
  ) returning id into v_id;

  perform public.write_audit_log(
    'delegate.assign', 'delegate_assignment', v_id, null,
    jsonb_build_object('profile_id', p_profile_id, 'university_id', p_university_id),
    p_university_id
  );
  return v_id;
end;
$$;

-- ============================ RPC: إنهاء تكليف مندوب ============================
create or replace function public.revoke_delegate(p_assignment_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.delegate_assignments%rowtype;
begin
  select * into v_row from public.delegate_assignments where id = p_assignment_id;
  if not found then
    raise exception 'التكليف غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.revoke')
      and public.can_access_scope(v_row.university_id, v_row.college_id, v_row.major_id, v_row.level_id, v_row.cohort_id)
    )
  ) then
    raise exception 'غير مصرّح بإنهاء هذا التكليف.' using errcode = '42501';
  end if;

  update public.delegate_assignments
    set status = 'revoked',
        end_date = coalesce(end_date, current_date)
  where id = p_assignment_id;

  perform public.write_audit_log(
    'delegate.revoke', 'delegate_assignment', p_assignment_id,
    jsonb_build_object('status', v_row.status),
    jsonb_build_object('status', 'revoked', 'reason', p_reason),
    v_row.university_id
  );
end;
$$;

-- ============================ RPC: انتساب/ترقية/نقل طالب ============================
-- يغلق الانتساب السارٍ (إن وُجد) ويُنشئ انتساباً جديداً — داخل معاملة واحدة.
create or replace function public.set_student_enrollment(
  p_student_id  uuid,
  p_major_id    uuid,
  p_level_id    uuid,
  p_cohort_id   uuid,
  p_section_id  uuid default null,
  p_reason      text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_university uuid;
  v_college    uuid;
  v_new_id     uuid;
  v_prev       public.student_enrollments%rowtype;
begin
  -- حل النطاق للتخصص المستهدف:
  select c.university_id, m.college_id into v_university, v_college
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = p_major_id;

  if v_university is null then
    raise exception 'التخصص غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (public.has_permission('students.enrollment.manage')
        and public.can_access_scope(v_university, v_college, p_major_id, p_level_id, p_cohort_id))
  ) then
    raise exception 'غير مصرّح بإدارة انتساب هذا الطالب.' using errcode = '42501';
  end if;

  -- إغلاق الانتساب السارٍ إن وُجد:
  select * into v_prev from public.student_enrollments
    where student_id = p_student_id and status = 'active';

  if found then
    update public.student_enrollments
      set status = 'transferred',
          end_date = current_date,
          reason = coalesce(p_reason, reason)
    where id = v_prev.id;
  end if;

  insert into public.student_enrollments (
    student_id, major_id, level_id, cohort_id, section_id, status, created_by
  ) values (
    p_student_id, p_major_id, p_level_id, p_cohort_id, p_section_id, 'active', auth.uid()
  ) returning id into v_new_id;

  perform public.write_audit_log(
    'enrollment.set', 'student_enrollment', v_new_id,
    case when v_prev.id is null then null
         else jsonb_build_object('previous_enrollment_id', v_prev.id, 'previous_status', v_prev.status) end,
    jsonb_build_object('student_id', p_student_id, 'major_id', p_major_id,
                       'level_id', p_level_id, 'cohort_id', p_cohort_id, 'section_id', p_section_id),
    v_university
  );
  return v_new_id;
end;
$$;

comment on function public.set_student_enrollment is
  'انتساب/ترقية/نقل طالب: يغلق السابق ويُنشئ جديداً في معاملة واحدة، مع تسجيل العملية.';
