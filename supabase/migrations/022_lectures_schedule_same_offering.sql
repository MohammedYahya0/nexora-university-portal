-- =============================================================================
-- 022_lectures_schedule_same_offering.sql
-- المرحلة الرابعة — المرحلة الفرعية D: ضمان أن الحصة المرتبطة بمحاضرة تتبع
-- الطرح نفسه.
--
-- لماذا trigger وليس مفتاحاً أجنبياً مركّباً؟
--   المفتاح المركّب (schedule_id, offering_id) → schedules(id, offering_id)
--   مع `on delete set null` كان سيُفرغ `offering_id` غير القابل للفراغ عند حذف
--   الحصة. لذلك نبقي `lectures_schedule_fk` كما هو (set null على schedule_id)،
--   ونفرض الاتساق عبر trigger مستقل يرفع 23514 (check_violation).
--
-- التحقق في طبقة التطبيق (`lectureScheduleError`) موجود لرسائل أوضح فقط،
-- والتفويض النهائي هنا في القاعدة.
--
-- idempotent.
-- =============================================================================

create or replace function public.lectures_schedule_offering_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offering uuid;
begin
  if new.schedule_id is null then
    return new;
  end if;

  select s.offering_id into v_offering
  from public.schedules s
  where s.id = new.schedule_id;

  if not found then
    return new;  -- المفتاح الأجنبي سيرفض لاحقاً.
  end if;

  if v_offering <> new.offering_id then
    raise exception 'الحصة المرتبطة لا تنتمي إلى الطرح نفسه.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;
comment on function public.lectures_schedule_offering_guard() is
  'حارس BEFORE INSERT/UPDATE على lectures: يضمن أن الحصة المرتبطة تتبع الطرح نفسه.';

drop trigger if exists trg_lectures_schedule_offering_guard on public.lectures;
create trigger trg_lectures_schedule_offering_guard
  before insert or update on public.lectures
  for each row execute function public.lectures_schedule_offering_guard();

revoke all on function public.lectures_schedule_offering_guard() from public, anon, authenticated;
