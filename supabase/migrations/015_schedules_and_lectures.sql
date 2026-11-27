-- =============================================================================
-- 015_schedules_and_lectures.sql
-- المرحلة الرابعة — المرحلة الفرعية B: الجداول الأسبوعية والمحاضرات المؤرّخة.
--
--   schedules  حصص الجدول الأسبوعية المتكررة (يوم + وقت + قاعة + نوع).
--   lectures   المحاضرات المؤرّخة (حدث تعليمي بتاريخ)، وقد ترتبط بحصة.
--
-- المبدأ:
-- - trigger يمنع تعارض نفس القاعة أو نفس مجموعة الحضور (شعبة/دفعة/تخصص-مستوى)
--   في نفس اليوم مع تداخل زمني، ضمن الجامعة نفسها، مع تجاهل الملغى/المؤرشف.
-- - القراءة عبر offering_in_scope / offering_matches_student (SECURITY DEFINER).
--
-- idempotent.
-- =============================================================================

-- ============================ 1) الجداول ============================
create table if not exists public.schedules (
  id           uuid primary key default gen_random_uuid(),
  offering_id  uuid not null,
  day_of_week  smallint not null,
  start_time   time not null,
  end_time     time not null,
  room         text,
  session_type text not null default 'lecture',
  status       text not null default 'scheduled',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint schedules_offering_fk
    foreign key (offering_id) references public.course_offerings (id) on delete cascade,
  constraint schedules_day_chk check (day_of_week between 0 and 6),
  constraint schedules_time_chk check (end_time > start_time),
  constraint schedules_room_len check (room is null or char_length(room) between 1 and 100),
  constraint schedules_session_type_chk
    check (session_type in ('lecture', 'lab', 'tutorial', 'seminar', 'other')),
  constraint schedules_status_chk
    check (status in ('scheduled', 'cancelled', 'modified', 'archived'))
);
comment on table public.schedules is
  'حصص الجدول الأسبوعية. 0=الأحد … 6=السبت. لا حذف نهائي (إلغاء/أرشفة).';
create index if not exists schedules_offering_idx on public.schedules (offering_id);
create index if not exists schedules_offering_day_idx on public.schedules (offering_id, day_of_week);
create index if not exists schedules_status_idx on public.schedules (status);

drop trigger if exists trg_schedules_updated_at on public.schedules;
create trigger trg_schedules_updated_at
  before update on public.schedules
  for each row execute function public.set_updated_at();

create table if not exists public.lectures (
  id           uuid primary key default gen_random_uuid(),
  offering_id  uuid not null,
  schedule_id  uuid,
  lecture_date date not null,
  start_time   time,
  end_time     time,
  room         text,
  topic        text,
  status       text not null default 'scheduled',
  notes        text,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint lectures_offering_fk
    foreign key (offering_id) references public.course_offerings (id) on delete cascade,
  constraint lectures_schedule_fk
    foreign key (schedule_id) references public.schedules (id) on delete set null,
  constraint lectures_time_chk
    check (start_time is null or end_time is null or end_time > start_time),
  constraint lectures_topic_len check (topic is null or char_length(topic) between 1 and 200),
  constraint lectures_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint lectures_status_chk
    check (status in ('scheduled', 'cancelled', 'modified', 'archived'))
);
comment on table public.lectures is
  'المحاضرات المؤرّخة (حدث تعليمي بتاريخ). الملفات تُخزَّن في resources وليست هنا.';
create index if not exists lectures_offering_date_idx on public.lectures (offering_id, lecture_date);
create index if not exists lectures_schedule_idx on public.lectures (schedule_id);
create index if not exists lectures_status_idx on public.lectures (status);

drop trigger if exists trg_lectures_updated_at on public.lectures;
create trigger trg_lectures_updated_at
  before update on public.lectures
  for each row execute function public.set_updated_at();

-- ============================ 2) حارس تعارض الجدول ============================
-- يمنع تداخل نفس القاعة أو نفس مجموعة الحضور في نفس اليوم ضمن الجامعة نفسها.
create or replace function public.schedules_conflict_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_university uuid;
  v_cohort     uuid;
  v_section    uuid;
  v_major      uuid;
  v_level      uuid;
begin
  if new.status in ('cancelled', 'archived') then
    return new;
  end if;

  select o.university_id, o.cohort_id, o.section_id, o.major_id, o.level_id
    into v_university, v_cohort, v_section, v_major, v_level
  from public.course_offerings o
  where o.id = new.offering_id;

  if not found then
    return new;  -- المفتاح الأجنبي سيرفض لاحقاً.
  end if;

  if exists (
    select 1
    from public.schedules s
    join public.course_offerings o2 on o2.id = s.offering_id
    where s.id is distinct from new.id
      and s.status not in ('cancelled', 'archived')
      and s.day_of_week = new.day_of_week
      and o2.university_id = v_university
      and s.start_time < new.end_time
      and new.start_time < s.end_time
      and (
        (
          new.room is not null and s.room is not null
          and lower(btrim(s.room)) = lower(btrim(new.room))
        )
        or case
             when v_section is not null then o2.section_id = v_section
             when v_cohort  is not null then o2.cohort_id  = v_cohort
             else (o2.cohort_id is null and o2.major_id = v_major and o2.level_id = v_level)
           end
      )
  ) then
    raise exception 'تعارض في الجدول: نفس القاعة أو نفس مجموعة الحضور في نفس اليوم.'
      using errcode = '23P01';
  end if;

  return new;
end;
$$;
comment on function public.schedules_conflict_guard() is
  'حارس BEFORE INSERT/UPDATE على schedules: يمنع تعارض القاعة/مجموعة الحضور زمنياً.';

drop trigger if exists trg_schedules_conflict_guard on public.schedules;
create trigger trg_schedules_conflict_guard
  before insert or update on public.schedules
  for each row execute function public.schedules_conflict_guard();

revoke all on function public.schedules_conflict_guard() from public, anon, authenticated;

-- ============================ 3) RLS ============================
alter table public.schedules enable row level security;
alter table public.lectures  enable row level security;

drop policy if exists schedules_select on public.schedules;
create policy schedules_select on public.schedules
  for select to authenticated
  using (public.offering_in_scope(offering_id) or public.offering_matches_student(offering_id));
drop policy if exists schedules_insert on public.schedules;
create policy schedules_insert on public.schedules
  for insert to authenticated
  with check (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id));
drop policy if exists schedules_update on public.schedules;
create policy schedules_update on public.schedules
  for update to authenticated
  using (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id))
  with check (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id));

drop policy if exists lectures_select on public.lectures;
create policy lectures_select on public.lectures
  for select to authenticated
  using (public.offering_in_scope(offering_id) or public.offering_matches_student(offering_id));
drop policy if exists lectures_insert on public.lectures;
create policy lectures_insert on public.lectures
  for insert to authenticated
  with check (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id));
drop policy if exists lectures_update on public.lectures;
create policy lectures_update on public.lectures
  for update to authenticated
  using (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id))
  with check (public.has_permission('schedules.manage') and public.offering_in_scope(offering_id));

-- ============================ 4) منح الجداول ============================
revoke all on public.schedules from anon, public;
revoke all on public.lectures  from anon, public;
grant select, insert, update on public.schedules to authenticated;
grant select, insert, update on public.lectures  to authenticated;
