-- =============================================================================
-- 011_delegates_rbac.sql
-- المرحلة الثالثة — المهمة E: المندوبون والتكليفات متعددة النطاقات + RBAC.
--
-- المبدأ الأمني:
-- - لا سياسات كتابة مباشرة على public.delegate_assignments / public.role_assignments:
--   الكتابة عبر RPC آمنة (SECURITY DEFINER) تتحقق من الصلاحية والنطاق ومنع
--   التصعيد الذاتي، وتأخذ هوية المنفذ من auth.uid() لا من العميل.
-- - إصلاح فجوة أمنية من المرحلة الثانية: الدوال assign_role/assign_delegate/
--   revoke_delegate كانت ممنوحة افتراضياً لـ anon/public (منح Supabase الافتراضي
--   لكل دالة جديدة). نلغيها صراحةً ونمنح authenticated فقط؛ والدوال تتحقق بنفسها.
-- - نضيف modified_by لتسجيل «من عدّل التكليف» (§6.2)، بجانب assigned_by الموجود.
-- - لا حذف نهائي: إنهاء التكليف/أرشفته تغيير حالة، ويبقى السجل في التاريخ.
-- =============================================================================

-- ============================ أعمدة التتبّع ============================
alter table public.delegate_assignments
  add column if not exists modified_by uuid references public.profiles (id) on delete set null;
alter table public.role_assignments
  add column if not exists modified_by uuid references public.profiles (id) on delete set null;

comment on column public.delegate_assignments.modified_by is 'من عدّل التكليف آخر مرة.';
comment on column public.role_assignments.modified_by is 'من عدّل الإسناد آخر مرة.';

-- ============================ إصلاح منح الدوال (فجوة المرحلة الثانية) ============================
-- نُلغي منح anon/public عن دوال المرحلة الثانية ونمنح authenticated فقط.
revoke all on function public.assign_role(uuid, text, uuid, uuid, uuid, uuid, uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.assign_role(uuid, text, uuid, uuid, uuid, uuid, uuid, date, date)
  to authenticated;

-- ============================ RPC: تعيين مندوب (نطاق كامل) ============================
-- نستبدل النسخة القديمة (بلا قسم/شعبة) بنسخة تشمل النطاق السبعة كاملاً (§6.1).
-- نأخذ البريد بدل المعرّف: يُحلّ الحساب داخل القاعدة (find_profile_by_email)
-- ولا نكشف خريطة البريد↔المعرّف للعميل (نفس نمط create_student في 010).
drop function if exists public.assign_delegate(uuid, uuid, uuid, uuid, uuid, uuid, date, date);
drop function if exists public.assign_delegate(uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date);

create or replace function public.assign_delegate(
  p_email         text,
  p_university_id uuid,
  p_college_id    uuid default null,
  p_department_id uuid default null,
  p_major_id      uuid default null,
  p_level_id      uuid default null,
  p_cohort_id     uuid default null,
  p_section_id    uuid default null,
  p_start_date    date default current_date,
  p_end_date      date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_id    uuid;
  v_id         uuid;
  v_profile_id uuid;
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

  if p_university_id is null then
    raise exception 'الجامعة مطلوبة لتعيين مندوب.' using errcode = '22023';
  end if;

  v_profile_id := public.find_profile_by_email(p_email);
  if v_profile_id is null then
    raise exception 'لا يوجد حساب مسجّل بهذا البريد. يجب إنشاء الحساب أولاً ثم تكليفه.'
      using errcode = 'P0002';
  end if;

  select id into v_role_id from public.roles where key = 'delegate';
  if v_role_id is null then
    raise exception 'دور المندوب غير معرّف.' using errcode = '22023';
  end if;

  insert into public.delegate_assignments (
    profile_id, role_id, university_id, college_id, department_id, major_id, level_id,
    cohort_id, section_id, start_date, end_date, status, assigned_by, modified_by
  ) values (
    v_profile_id, v_role_id, p_university_id, p_college_id, p_department_id, p_major_id,
    p_level_id, p_cohort_id, p_section_id, coalesce(p_start_date, current_date), p_end_date,
    'active', auth.uid(), auth.uid()
  ) returning id into v_id;

  perform public.write_audit_log(
    'delegate.assign', 'delegate_assignment', v_id, null,
    jsonb_build_object(
      'profile_id', v_profile_id, 'university_id', p_university_id, 'college_id', p_college_id,
      'department_id', p_department_id, 'major_id', p_major_id, 'level_id', p_level_id,
      'cohort_id', p_cohort_id, 'section_id', p_section_id,
      'start_date', coalesce(p_start_date, current_date), 'end_date', p_end_date
    ),
    p_university_id
  );
  return v_id;
end;
$$;
comment on function public.assign_delegate(text, uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date) is
  'تعيين مندوب (بالبريد) بنطاق أكاديمي كامل (جامعة/كلية/قسم/تخصص/مستوى/دفعة/شعبة). يتطلب delegates.assign وضمن النطاق.';

revoke all on function public.assign_delegate(text, uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.assign_delegate(text, uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date)
  to authenticated;

-- ============================ RPC: تعديل تكليف مندوب ============================
-- يعدّل النطاق (الكلية/القسم/التخصص/المستوى/الدفعة/الشعبة) والتواريخ لتكليف سارٍ.
-- الجامعة ثابتة (تغييرها = تكليف جديد) لمنع النقل الأفقي بين الجامعات.
create or replace function public.update_delegate(
  p_assignment_id uuid,
  p_college_id    uuid default null,
  p_department_id uuid default null,
  p_major_id      uuid default null,
  p_level_id      uuid default null,
  p_cohort_id     uuid default null,
  p_section_id    uuid default null,
  p_start_date    date default null,
  p_end_date      date default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.delegate_assignments%rowtype;
begin
  select * into v_old from public.delegate_assignments where id = p_assignment_id;
  if not found then
    raise exception 'التكليف غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.assign')
      and public.can_access_scope(v_old.university_id, v_old.college_id, v_old.major_id, v_old.level_id, v_old.cohort_id)
      and public.can_access_scope(v_old.university_id, p_college_id, p_major_id, p_level_id, p_cohort_id)
    )
  ) then
    raise exception 'غير مصرّح بتعديل هذا التكليف أو بنقل نطاقه.' using errcode = '42501';
  end if;

  if v_old.status <> 'active' then
    raise exception 'لا يمكن تعديل تكليف غير سارٍ (الحالة: %).', v_old.status using errcode = '22023';
  end if;

  update public.delegate_assignments
    set college_id    = p_college_id,
        department_id = p_department_id,
        major_id      = p_major_id,
        level_id      = p_level_id,
        cohort_id     = p_cohort_id,
        section_id    = p_section_id,
        start_date    = coalesce(p_start_date, start_date),
        end_date      = p_end_date,
        modified_by   = auth.uid()
  where id = p_assignment_id;

  perform public.write_audit_log(
    'delegate.update', 'delegate_assignment', p_assignment_id,
    jsonb_build_object(
      'college_id', v_old.college_id, 'department_id', v_old.department_id, 'major_id', v_old.major_id,
      'level_id', v_old.level_id, 'cohort_id', v_old.cohort_id, 'section_id', v_old.section_id,
      'start_date', v_old.start_date, 'end_date', v_old.end_date
    ),
    jsonb_build_object(
      'college_id', p_college_id, 'department_id', p_department_id, 'major_id', p_major_id,
      'level_id', p_level_id, 'cohort_id', p_cohort_id, 'section_id', p_section_id,
      'start_date', coalesce(p_start_date, v_old.start_date), 'end_date', p_end_date
    ),
    v_old.university_id
  );
end;
$$;
comment on function public.update_delegate(uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date) is
  'تعديل نطاق/تواريخ تكليف مندوب سارٍ. يتطلب delegates.assign وضمن النطاق القديم والجديد.';

revoke all on function public.update_delegate(uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date)
  from public, anon, authenticated;
grant execute on function public.update_delegate(uuid, uuid, uuid, uuid, uuid, uuid, uuid, date, date)
  to authenticated;

-- ============================ RPC: تغيير حالة تكليف ============================
-- الإيقاف/الإنهاء/الأرشفة تغيير حالة لا حذف؛ يبقى السجل في التاريخ (§6.2، §14.2-15).
create or replace function public.set_delegate_status(
  p_assignment_id uuid,
  p_status        text,
  p_reason        text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old    public.delegate_assignments%rowtype;
  v_status text := btrim(p_status);
  v_reason text := nullif(btrim(p_reason), '');
begin
  select * into v_old from public.delegate_assignments where id = p_assignment_id;
  if not found then
    raise exception 'التكليف غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.revoke')
      and public.can_access_scope(v_old.university_id, v_old.college_id, v_old.major_id, v_old.level_id, v_old.cohort_id)
    )
  ) then
    raise exception 'غير مصرّح بإنهاء هذا التكليف.' using errcode = '42501';
  end if;

  if v_status not in ('ended', 'revoked', 'archived') then
    raise exception 'حالة إغلاق غير مسموحة: %.', v_status using errcode = '22023';
  end if;

  if v_old.status <> 'active' then
    raise exception 'التكليف ليس سارياً (الحالة: %).', v_old.status using errcode = '22023';
  end if;

  update public.delegate_assignments
    set status      = v_status,
        end_date    = coalesce(end_date, current_date),
        modified_by = auth.uid()
  where id = p_assignment_id;

  perform public.write_audit_log(
    'delegate.status', 'delegate_assignment', p_assignment_id,
    jsonb_build_object('status', v_old.status),
    jsonb_build_object('status', v_status, 'reason', v_reason),
    v_old.university_id
  );
end;
$$;
comment on function public.set_delegate_status(uuid, text, text) is
  'إنهاء/إيقاف/أرشفة تكليف مندوب سارٍ (تغيير حالة بلا حذف). يتطلب delegates.revoke.';

revoke all on function public.set_delegate_status(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.set_delegate_status(uuid, text, text) to authenticated;

-- نُزيل الدالة القديمة revoke_delegate (استُبدلت بـ set_delegate_status) إن وُجدت.
drop function if exists public.revoke_delegate(uuid, text);

-- ============================ ظهور أسماء المندوبين ============================
-- سياسة profiles_select الأصلية تسمح بالقراءة لنفس المستخدم/مدير النظام/نطاق
-- الطلاب فقط، فلا يرى مسؤول الكلية اسم مندوبه. نضيف دالة نطاق محدودة: تُقرأ
-- الملفات الشخصية للأشخاص المكلّفين كمندوبين ضمن نطاق المشاهد.
create or replace function public.can_view_delegate_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin()
    or (
      public.has_permission('delegates.read')
      and exists (
        select 1
        from public.delegate_assignments da
        where da.profile_id = p_profile_id
          and public.can_access_scope(
            da.university_id, da.college_id, da.major_id, da.level_id, da.cohort_id)
      )
    );
$$;
comment on function public.can_view_delegate_profile(uuid) is
  'هل يحق للمشاهد قراءة ملف شخصي لشخص مكلّف كمندوب ضمن نطاقه؟ (لبناء واجهة المندوبين).';
-- تُمنح للمصادقين لأنها تُستدعى من سياسة profiles_select؛ لا تكشف بيانات بحد ذاتها
-- (تُعيد منطقية وصول فقط). نُلغي منح anon/public صراحةً.
revoke all on function public.can_view_delegate_profile(uuid) from public, anon, authenticated;
grant execute on function public.can_view_delegate_profile(uuid) to authenticated;

-- توسيع سياسة قراءة الملفات الشخصية (سياسة جديدة تحلّ محل القديمة).
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_system_admin()
    or public.can_access_student(id)
    or public.can_view_delegate_profile(id)
  );
