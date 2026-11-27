-- ============================================================
-- PART 14 -- FROM: 007_security_helpers.sql (chunk 3)
-- ============================================================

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
