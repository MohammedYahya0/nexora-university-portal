-- =============================================================================
-- 010_student_management.sql
-- المرحلة الثالثة — المهمة D: إدارة الطلاب والانتساب الأكاديمي التاريخي.
--
-- المبدأ الأمني:
-- - لا توجد سياسة INSERT على public.profiles أو public.students في 008، لذا
--   إنشاء طالب وربطه بحساب يتطلّب RPC آمنة (SECURITY DEFINER) لا تُقبل هوية
--   المنفذ من العميل؛ تُؤخذ من auth.uid().
-- - البريد الإلكتروني مخزّن في auth.users (محجوب عن RLS). لا نُصدّر دالة حل
--   الحساب من البريد؛ تُستدعى داخلياً فقط لتجنّب كشف بريد↔معرّف للعميل.
-- - لا نحذف سجلات: إنهاء الانتساب تغيير حالة، والانتساب السابق يُغلق لا يُستبدل.
-- - كل دالة تتحقق من الصلاحية والنطاق بنفسها، وتُسجّل العملية في audit_logs.
-- =============================================================================

-- ============================ حل الحساب من البريد ============================
-- دالة داخلية (غير مصدَّرة) لحل معرّف الحساب من البريد الإلكتروني.
-- تُستدعى من RPC الإنشاء فقط، ولا يجوز منحها للعميل.
create or replace function public.find_profile_by_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where lower(u.email) = lower(btrim(p_email))
  limit 1;
$$;
comment on function public.find_profile_by_email(text) is
  'يحل معرّف الحساب من البريد (SECURITY DEFINER). للاستخدام الداخلي فقط، لا يُصدَّر للعميل.';
-- منع الاستدعاء من العملاء: منح Supabase الافتراضي يمنح anon/authenticated تنفيذ
-- الدوال الجديدة، لذا نلغيها صراحةً (public وحده لا يكفي).
revoke all on function public.find_profile_by_email(text) from public, anon, authenticated;

-- ============================ RPC: إنشاء طالب ============================
-- يربط حساباً موجوداً (بالبريد) بسجل طالب جديد، ويُنشئ انتساباً مبدئياً سارياً.
-- لا ينشئ حساب مصادقة (يتطلّب Admin API/service_role) — مسار الدعوة موثّق كسؤال مفتوح.
create or replace function public.create_student(
  p_email          text,
  p_full_name      text,
  p_student_number text,
  p_major_id       uuid,
  p_level_id       uuid,
  p_cohort_id      uuid,
  p_section_id     uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id    uuid;
  v_university    uuid;
  v_college       uuid;
  v_student_id    uuid;
  v_enrollment_id uuid;
  v_number        text := nullif(btrim(p_student_number), '');
begin
  if not public.has_permission('students.create') then
    raise exception 'غير مصرّح بإضافة طلاب.' using errcode = '42501';
  end if;

  -- حل النطاق من التخصص المستهدف.
  select c.university_id, m.college_id into v_university, v_college
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = p_major_id;

  if v_university is null then
    raise exception 'التخصص غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or public.can_access_scope(v_university, v_college, p_major_id, p_level_id, p_cohort_id)
  ) then
    raise exception 'غير مصرّح بإضافة طالب خارج نطاقك.' using errcode = '42501';
  end if;

  -- الربط بحساب موجود عبر البريد (لا نُنشئ حسابات مصادقة هنا).
  v_profile_id := public.find_profile_by_email(p_email);
  if v_profile_id is null then
    raise exception 'لا يوجد حساب مسجّل بهذا البريد. يجب إنشاء الحساب أولاً ثم ربطه.'
      using errcode = 'P0002';
  end if;

  -- منع تكرار سجل الطالب.
  if exists (select 1 from public.students s where s.id = v_profile_id) then
    raise exception 'هذا الحساب مسجّل كطالب بالفعل.' using errcode = '23505';
  end if;

  -- ضمان وجود الملف الشخصي (يُنشأ عادةً عبر handle_new_user) ثم تحديث الاسم.
  insert into public.profiles (id, full_name)
  values (v_profile_id, coalesce(nullif(btrim(p_full_name), ''), 'مستخدم'))
  on conflict (id) do nothing;

  if p_full_name is not null and btrim(p_full_name) <> '' then
    update public.profiles set full_name = btrim(p_full_name) where id = v_profile_id;
  end if;

  -- إنشاء سجل الطالب.
  insert into public.students (id, student_number)
  values (v_profile_id, v_number)
  returning id into v_student_id;

  -- انتساب مبدئي سارٍ (قيود 005 تتحقق من اتساق التخصص/المستوى/الدفعة/الشعبة).
  insert into public.student_enrollments (
    student_id, major_id, level_id, cohort_id, section_id, status, created_by
  ) values (
    v_profile_id, p_major_id, p_level_id, p_cohort_id, p_section_id, 'active', auth.uid()
  ) returning id into v_enrollment_id;

  perform public.write_audit_log(
    'student.create', 'student', v_student_id, null,
    jsonb_build_object(
      'student_number', v_number, 'major_id', p_major_id, 'level_id', p_level_id,
      'cohort_id', p_cohort_id, 'section_id', p_section_id, 'enrollment_id', v_enrollment_id
    ),
    v_university
  );

  return v_student_id;
end;
$$;
comment on function public.create_student(text, text, text, uuid, uuid, uuid, uuid) is
  'إنشاء طالب وربطه بحساب موجود + انتساب مبدئي. يتطلب students.create وضمن النطاق.';

revoke all on function public.create_student(text, text, text, uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_student(text, text, text, uuid, uuid, uuid, uuid) to authenticated;

-- ============================ RPC: تعديل بيانات الطالب ============================
-- يعدّل الاسم/الهاتف/الرقم الجامعي/حالة الحساب. لا يغيّر الانتساب (له RPC مستقل).
create or replace function public.update_student(
  p_student_id     uuid,
  p_full_name      text,
  p_phone          text default null,
  p_student_number text default null,
  p_status         text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_profile public.profiles%rowtype;
  v_old_student public.students%rowtype;
  v_student_no  text := nullif(btrim(p_student_number), '');
  v_phone       text := nullif(btrim(p_phone), '');
  v_status      text := nullif(btrim(p_status), '');
  v_university  uuid;
begin
  if not public.has_permission('students.update') then
    raise exception 'غير مصرّح بتعديل بيانات الطلاب.' using errcode = '42501';
  end if;

  if not (public.is_system_admin() or public.can_access_student(p_student_id)) then
    raise exception 'غير مصرّح بتعديل هذا الطالب.' using errcode = '42501';
  end if;

  select * into v_old_student from public.students where id = p_student_id;
  if not found then
    raise exception 'سجل الطالب غير موجود.' using errcode = 'P0002';
  end if;

  select * into v_old_profile from public.profiles where id = p_student_id;

  if v_status is not null and v_status not in ('active', 'pending', 'suspended', 'disabled') then
    raise exception 'حالة حساب غير مسموحة: %', v_status using errcode = '22023';
  end if;

  update public.profiles
    set full_name = coalesce(nullif(btrim(p_full_name), ''), full_name),
        phone     = v_phone,
        status    = coalesce(v_status, status)
  where id = p_student_id;

  update public.students
    set student_number = v_student_no
  where id = p_student_id;

  -- جامعة الطالب من انتسابه السارٍ (لسجل التدقيق) إن وُجدت.
  select c.university_id into v_university
  from public.student_enrollments e
  join public.majors m on m.id = e.major_id
  join public.colleges c on c.id = m.college_id
  where e.student_id = p_student_id and e.status = 'active'
  limit 1;

  perform public.write_audit_log(
    'student.update', 'student', p_student_id,
    jsonb_build_object(
      'full_name', v_old_profile.full_name, 'phone', v_old_profile.phone,
      'status', v_old_profile.status, 'student_number', v_old_student.student_number
    ),
    jsonb_build_object(
      'full_name', coalesce(nullif(btrim(p_full_name), ''), v_old_profile.full_name),
      'phone', v_phone, 'status', coalesce(v_status, v_old_profile.status),
      'student_number', v_student_no
    ),
    v_university
  );
end;
$$;
comment on function public.update_student(uuid, text, text, text, text) is
  'تعديل بيانات الطالب (الملف الشخصي + الرقم الجامعي + الحالة). يتطلب students.update.';

revoke all on function public.update_student(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.update_student(uuid, text, text, text, text) to authenticated;

-- ============================ RPC: إنهاء انتساب الطالب ============================
-- يُغلق الانتساب السارٍ بحالة نهائية (منتهٍ/متخرج/منسحب) مع تاريخ نهاية وسبب اختياري.
-- النقل/الترقية مسارهما set_student_enrollment (يُغلق السابق بحالة transferred).
create or replace function public.end_student_enrollment(
  p_student_id uuid,
  p_status     text,
  p_reason     text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prev       public.student_enrollments%rowtype;
  v_university uuid;
  v_status     text := btrim(p_status);
  v_reason     text := nullif(btrim(p_reason), '');
begin
  if not public.has_permission('students.enrollment.manage') then
    raise exception 'غير مصرّح بإدارة انتساب الطلاب.' using errcode = '42501';
  end if;

  if not (public.is_system_admin() or public.can_access_student(p_student_id)) then
    raise exception 'غير مصرّح بإدارة انتساب هذا الطالب.' using errcode = '42501';
  end if;

  if v_status not in ('ended', 'graduated', 'withdrawn') then
    raise exception 'حالة إغلاق غير مسموحة: %. استخدم النقل عبر مسار الانتساب.', v_status
      using errcode = '22023';
  end if;

  select * into v_prev from public.student_enrollments
    where student_id = p_student_id and status = 'active';

  if not found then
    raise exception 'لا يوجد انتساب سارٍ لهذا الطالب.' using errcode = 'P0002';
  end if;

  update public.student_enrollments
    set status = v_status,
        end_date = current_date,
        reason = coalesce(v_reason, reason)
  where id = v_prev.id;

  select c.university_id into v_university
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = v_prev.major_id;

  perform public.write_audit_log(
    'student.enrollment.end', 'student_enrollment', v_prev.id,
    jsonb_build_object('status', v_prev.status),
    jsonb_build_object('status', v_status, 'reason', v_reason),
    v_university
  );
end;
$$;
comment on function public.end_student_enrollment(uuid, text, text) is
  'إنهاء انتساب الطالب السارٍ بحالة نهائية. يتطلب students.enrollment.manage.';

revoke all on function public.end_student_enrollment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.end_student_enrollment(uuid, text, text) to authenticated;
