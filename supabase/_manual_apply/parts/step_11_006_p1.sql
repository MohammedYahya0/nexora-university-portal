-- ============================================================
-- PART 11 -- FROM: 006_audit_logs.sql (chunk 1)
-- ============================================================
-- =============================================================================
-- 006_audit_logs.sql
-- المرحلة الثانية — سجل العمليات (Audit Logs).
-- سجل شبه ثابت (append-only): لا تعديل ولا حذف من أدوار التطبيق (يُفرض في RLS).
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

create table if not exists public.audit_logs (
  id                uuid primary key default gen_random_uuid(),
  actor_profile_id  uuid references public.profiles (id) on delete set null,
  action            text not null,
  entity_type       text not null,
  entity_id         uuid,
  occurred_at       timestamptz not null default now(),
  old_values        jsonb,
  new_values        jsonb,
  university_id     uuid references public.universities (id) on delete set null,
  constraint audit_logs_action_len check (char_length(action) between 1 and 80),
  constraint audit_logs_entity_type_len check (char_length(entity_type) between 1 and 80)
);
comment on table public.audit_logs is
  'سجل العمليات الإدارية. لا تُسجَّل كلمات مرور أو رموز جلسات أو مفاتيح. append-only.';

create index if not exists audit_logs_actor_idx on public.audit_logs (actor_profile_id);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index if not exists audit_logs_occurred_idx on public.audit_logs (occurred_at desc);
create index if not exists audit_logs_university_idx on public.audit_logs (university_id);

-- ============================ دالة تسجيل مساعدة ============================
-- تُستدعى من الـRPC الخادمية لتسجيل عملية. SECURITY DEFINER لضمان الكتابة رغم RLS.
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

comment on function public.write_audit_log is
  'تسجيل عملية في audit_logs. المنفذ يُؤخذ من auth.uid() ولا يُقبل من العميل.';
