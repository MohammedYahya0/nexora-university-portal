-- ============================================================
-- PART 12 -- FROM: 007_security_helpers.sql (chunk 1)
-- ============================================================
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
