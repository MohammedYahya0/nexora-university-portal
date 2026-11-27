-- =============================================================================
-- 012_audit_log_read.sql
-- المرحلة الثالثة — المهمة G: قراءة سجل التدقيق الحقيقي + إغلاق فجوتين أمنيتين.
--
-- المبدأ:
-- - سجل التدقيق يجب أن يبقى موثوقاً: المنفّذ يُؤخذ من auth.uid() لا من العميل،
--   ولا يجوز لمستخدم عادي تسجيل عملية في نطاق جامعة خارج صلاحيته.
-- - العزل بين الجامعات يُفرض في RLS وفي دالة القراءة (SECURITY DEFINER).
-- - القراءة عبر RPC (read_audit_logs) لأن سياسة profiles_select قد تمنع
--   مدير الكلية/الجامعة من قراءة أسماء منفّذي العمليات؛ الدالة تتجاوز RLS
--   بحكم definer مع فرض النطاق داخلياً.
--
-- idempotent: إعادة التشغيل لا تُنشئ تكراراً ولا تُغيّر النتيجة.
-- =============================================================================

-- ============================ 1) إغلاق فجوة منح write_audit_log ============================
-- الدالة تُستدعى من إجراءات الخادم (بجلسة authenticated) ومن RPC أخرى (بصلاحية
-- المالك)، لذا نُبقي منح authenticated ونُلغي anon/public (منح Supabase الافتراضي
-- لكل دالة جديدة كان يسمح لـanon بالتسجيل).
revoke all on function public.write_audit_log(text, text, uuid, jsonb, jsonb, uuid)
  from public, anon;
grant execute on function public.write_audit_log(text, text, uuid, jsonb, jsonb, uuid)
  to authenticated;

-- تحصين الدالة (بلا تغيير في التوقيع):
--   * تتطلب جلسة مصادَقة (auth.uid() غير فارغ).
--   * تمنع تسجيل عملية في نطاق جامعة لا يصلها المنفّذ (منع الحقن الأفقي بين الجامعات).
--   * لا تزال تأخذ المنفّذ من auth.uid() دائماً، ولا تقبل actor من العميل.
create or replace function public.write_audit_log(
  p_action        text,
  p_entity_type   text,
  p_entity_id     uuid,
  p_old_values    jsonb default null,
  p_new_values    jsonb default null,
  p_university_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'غير مصرّح: لا جلسة مصادَقة لتسجيل العملية.' using errcode = '42501';
  end if;

  if p_university_id is not null
     and not (public.is_system_admin() or public.can_access_university(p_university_id)) then
    raise exception 'غير مصرّح: تسجيل عملية في نطاق جامعة خارج صلاحيتك.' using errcode = '42501';
  end if;

  insert into public.audit_logs (
    actor_profile_id, action, entity_type, entity_id, old_values, new_values, university_id
  )
  values (
    auth.uid(), p_action, p_entity_type, p_entity_id, p_old_values, p_new_values, p_university_id
  )
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.write_audit_log(text, text, uuid, jsonb, jsonb, uuid) is
  'تسجيل عملية في audit_logs. المنفّذ من auth.uid()، ويُرفض التسجيل في نطاق جامعة خارج صلاحية المنفّذ.';

-- ============================ 2) عزل قراءة سجل التدقيق بين الجامعات ============================
-- السياسة السابقة: is_system_admin() or has_permission('audit.read') — أي أن أي
-- مدير جامعة/كلية لديه audit.read يقرأ سجل كل الجامعات (تسريب أفقي). نقيّدها بنطاق
-- الجامعة، ونحجب الصفوف النظامية (university_id = null) عن غير مدير النظام.
drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (
    public.is_system_admin()
    or (
      public.has_permission('audit.read')
      and university_id is not null
      and public.can_access_university(university_id)
    )
  );
-- لا سياسات INSERT/UPDATE/DELETE (الكتابة عبر write_audit_log فقط). تأكيد صريح
-- بأن دور التطبيق لا يستطيع الكتابة المباشرة في الجدول، وأن anon لا يملك أي
-- منح على الجدول أصلاً (دفاع في العمق؛ القراءة عبر read_audit_logs فقط).
revoke all on public.audit_logs from anon, public;
grant select on public.audit_logs to authenticated;
revoke insert, update, delete on public.audit_logs from authenticated;

-- ============================ 3) RPC قراءة سجل التدقيق ============================
-- تُعيد صفوفاً مُثراة (اسم المنفّذ ودوره الأعلى، واسم الجامعة) ضمن نطاق المشاهد.
-- تتطلب audit.read أو أن يكون مدير نظام. SECURITY DEFINER لقراءة أسماء المنفّذين.
create or replace function public.read_audit_logs(p_limit integer default 100)
returns table (
  id               uuid,
  actor_profile_id uuid,
  actor_name       text,
  actor_role_key   text,
  action           text,
  entity_type      text,
  entity_id        uuid,
  occurred_at      timestamptz,
  old_values       jsonb,
  new_values       jsonb,
  university_id    uuid,
  university_name  text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 500);
begin
  if not (public.is_system_admin() or public.has_permission('audit.read')) then
    raise exception 'غير مصرّح: لا تملك صلاحية قراءة سجل التدقيق.' using errcode = '42501';
  end if;

  return query
  select
    al.id,
    al.actor_profile_id,
    p.full_name,
    (
      select r.key
      from public.role_assignments ra
      join public.roles r on r.id = ra.role_id
      where ra.profile_id = al.actor_profile_id
        and ra.status = 'active'
        and (ra.start_date is null or ra.start_date <= current_date)
        and (ra.end_date is null or ra.end_date >= current_date)
      order by case r.key
        when 'system_admin' then 1
        when 'university_admin' then 2
        when 'college_admin' then 3
        when 'delegate' then 4
        when 'student' then 5
        else 6
      end
      limit 1
    ),
    al.action,
    al.entity_type,
    al.entity_id,
    al.occurred_at,
    al.old_values,
    al.new_values,
    al.university_id,
    u.name
  from public.audit_logs al
  left join public.profiles p on p.id = al.actor_profile_id
  left join public.universities u on u.id = al.university_id
  where public.is_system_admin()
     or (al.university_id is not null and public.can_access_university(al.university_id))
  order by al.occurred_at desc, al.id desc
  limit v_limit;
end;
$$;
comment on function public.read_audit_logs(integer) is
  'قراءة سجل التدقيق ضمن نطاق المشاهد (مدير النظام يرى الكل؛ غيره حسب نطاق جامعته). تتطلب audit.read.';

revoke all on function public.read_audit_logs(integer) from public, anon, authenticated;
grant execute on function public.read_audit_logs(integer) to authenticated;
