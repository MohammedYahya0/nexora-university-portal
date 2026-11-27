-- =============================================================================
-- 018_exams_and_calendar.sql
-- المرحلة الرابعة — المرحلة الفرعية B: الاختبارات + التقويم الأكاديمي
-- + استكمال قيود سلامة وردت في نموذج البيانات (02-data-model-and-erd.md).
--
--   exams                   الاختبارات ومواعيدها (مرتبطة بالطرح).
--   academic_calendar_events أحداث التقويم الأكاديمي (جامعة/سنة/فصل + نطاق اختياري).
--
-- المبدأ:
-- - الاختبار يُقرأ وفق نطاق الطرح (إداري) أو انتساب الطالب.
-- - حدث التقويم لا يظهر إلا منشوراً وضمن نطاق المشاهد؛ النشر يتطلب calendar.publish.
-- - لا حذف نهائي (إلغاء/أرشفة).
--
-- idempotent: إعادة التشغيل لا تُنشئ تكراراً ولا تُغيّر النتيجة.
-- =============================================================================

-- ============================ 1) الاختبارات ============================
create table if not exists public.exams (
  id               uuid primary key default gen_random_uuid(),
  offering_id      uuid not null,
  exam_type        text not null default 'other',
  title            text,
  exam_date        date not null,
  start_time       time,
  end_time         time,
  duration_minutes integer,
  location         text,
  status           text not null default 'scheduled',
  notes            text,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint exams_offering_fk
    foreign key (offering_id) references public.course_offerings (id) on delete cascade,
  constraint exams_type_chk
    check (exam_type in ('midterm', 'final', 'quiz', 'practical', 'oral', 'other')),
  constraint exams_title_len check (title is null or char_length(title) between 1 and 200),
  constraint exams_time_chk
    check (start_time is null or end_time is null or end_time > start_time),
  constraint exams_duration_chk check (duration_minutes is null or duration_minutes > 0),
  constraint exams_location_len check (location is null or char_length(location) between 1 and 150),
  constraint exams_notes_len check (notes is null or char_length(notes) <= 2000),
  constraint exams_status_chk
    check (status in ('scheduled', 'cancelled', 'modified', 'archived'))
);
comment on table public.exams is
  'اختبارات الطرح (نوع/تاريخ/وقت/مدة/مكان). لا حذف نهائي (إلغاء/أرشفة).';
create index if not exists exams_offering_date_idx on public.exams (offering_id, exam_date);
create index if not exists exams_date_idx on public.exams (exam_date);
create index if not exists exams_status_idx on public.exams (status);

drop trigger if exists trg_exams_updated_at on public.exams;
create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

-- ============================ 2) أحداث التقويم ============================
create table if not exists public.academic_calendar_events (
  id               uuid primary key default gen_random_uuid(),
  university_id    uuid not null,
  academic_year_id uuid,
  semester_id      uuid,
  college_id       uuid,
  major_id         uuid,
  level_id         uuid,
  cohort_id        uuid,
  title            text not null,
  description      text,
  event_type       text not null default 'event',
  starts_at        timestamptz not null,
  ends_at          timestamptz,
  all_day          boolean not null default false,
  status           text not null default 'draft',
  published_at     timestamptz,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint calendar_events_id_university_key unique (id, university_id),
  constraint calendar_events_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint calendar_events_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint calendar_events_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint calendar_events_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint calendar_events_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint calendar_events_year_scope_fk
    foreign key (academic_year_id, university_id) references public.academic_years (id, university_id) on delete restrict,
  constraint calendar_events_semester_scope_fk
    foreign key (semester_id, academic_year_id) references public.semesters (id, academic_year_id) on delete restrict,

  constraint calendar_events_title_len check (char_length(title) between 2 and 200),
  constraint calendar_events_description_len check (description is null or char_length(description) <= 5000),
  constraint calendar_events_type_chk check (event_type in (
    'semester_start', 'semester_end', 'holiday', 'exam_period',
    'registration', 'event', 'other')),
  constraint calendar_events_window_chk check (ends_at is null or ends_at >= starts_at),
  constraint calendar_events_status_chk check (status in ('draft', 'published', 'archived')),
  constraint calendar_events_published_chk check (status <> 'published' or published_at is not null),
  constraint calendar_events_scope_chain_chk check (
    (major_id   is null or college_id is not null) and
    (level_id   is null or major_id   is not null) and
    (cohort_id  is null or level_id   is not null)
  )
);
comment on table public.academic_calendar_events is
  'التقويم الأكاديمي — أحداث بمواعيد (UTC). الظهور للمنشور ضمن النطاق فقط. لا حذف نهائي.';
create index if not exists calendar_events_university_start_idx
  on public.academic_calendar_events (university_id, starts_at);
create index if not exists calendar_events_year_idx on public.academic_calendar_events (academic_year_id);
create index if not exists calendar_events_semester_idx on public.academic_calendar_events (semester_id);
create index if not exists calendar_events_status_idx on public.academic_calendar_events (status);

drop trigger if exists trg_calendar_events_updated_at on public.academic_calendar_events;
create trigger trg_calendar_events_updated_at
  before update on public.academic_calendar_events
  for each row execute function public.set_updated_at();

-- ============================ 3) حارس نشر التقويم ============================
create or replace function public.calendar_publish_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_newly_published boolean;
begin
  if new.status = 'published' then
    v_newly_published := (tg_op = 'INSERT');
    if not v_newly_published then
      v_newly_published := (old.status is distinct from 'published');
    end if;
    if v_newly_published then
      if not public.has_permission('calendar.publish') then
        raise exception 'غير مصرّح بنشر حدث التقويم.' using errcode = '42501';
      end if;
      new.published_at := coalesce(new.published_at, now());
    end if;
  end if;
  return new;
end;
$$;
comment on function public.calendar_publish_guard() is
  'حارس النشر: يتطلب calendar.publish ويضبط published_at عند الانتقال إلى published.';

drop trigger if exists trg_calendar_publish_guard on public.academic_calendar_events;
create trigger trg_calendar_publish_guard
  before insert or update on public.academic_calendar_events
  for each row execute function public.calendar_publish_guard();

revoke all on function public.calendar_publish_guard() from public, anon, authenticated;

-- ============================ 4) دالة ظهور حدث التقويم ============================
create or replace function public.can_view_calendar_event(p_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.academic_calendar_events e
    where e.id = p_event
      and e.status = 'published'
      and (
        (
          e.college_id is null and e.major_id is null
          and e.level_id is null and e.cohort_id is null
          and public.is_in_university(e.university_id)
        )
        or public.student_matches_scope(
              e.university_id, e.college_id, null, e.major_id, e.level_id, e.cohort_id, null)
        or public.scope_intersects(
              e.university_id, e.college_id, null, e.major_id, e.level_id, e.cohort_id, null)
      )
  );
$$;
comment on function public.can_view_calendar_event(uuid) is
  'هل يظهر حدث التقويم للمستخدم؟ (منشور + نطاق الجامعة أو استهداف مطابق).';

revoke all on function public.can_view_calendar_event(uuid) from public, anon, authenticated;
grant execute on function public.can_view_calendar_event(uuid) to authenticated;

-- ============================ 5) RLS ============================
alter table public.exams                    enable row level security;
alter table public.academic_calendar_events enable row level security;

-- الاختبارات
drop policy if exists exams_select on public.exams;
create policy exams_select on public.exams
  for select to authenticated
  using (public.offering_in_scope(offering_id) or public.offering_matches_student(offering_id));
drop policy if exists exams_insert on public.exams;
create policy exams_insert on public.exams
  for insert to authenticated
  with check (public.has_permission('exams.manage') and public.offering_in_scope(offering_id));
drop policy if exists exams_update on public.exams;
create policy exams_update on public.exams
  for update to authenticated
  using (public.has_permission('exams.manage') and public.offering_in_scope(offering_id))
  with check (public.has_permission('exams.manage') and public.offering_in_scope(offering_id));

-- أحداث التقويم
drop policy if exists calendar_events_select on public.academic_calendar_events;
create policy calendar_events_select on public.academic_calendar_events
  for select to authenticated
  using (
    public.can_view_calendar_event(id)
    or (
      public.has_permission('calendar.manage')
      and public.can_access_scope(p_university := university_id)
    )
  );
drop policy if exists calendar_events_insert on public.academic_calendar_events;
create policy calendar_events_insert on public.academic_calendar_events
  for insert to authenticated
  with check (
    public.has_permission('calendar.manage')
    and public.can_access_scope(p_university := university_id)
  );
drop policy if exists calendar_events_update on public.academic_calendar_events;
create policy calendar_events_update on public.academic_calendar_events
  for update to authenticated
  using (
    public.has_permission('calendar.manage')
    and public.can_access_scope(p_university := university_id)
  )
  with check (
    public.has_permission('calendar.manage')
    and public.can_access_scope(p_university := university_id)
  );

-- ============================ 6) منح الجداول ============================
revoke all on public.exams                     from anon, public;
revoke all on public.academic_calendar_events  from anon, public;
grant select, insert, update on public.exams                    to authenticated;
grant select, insert, update on public.academic_calendar_events to authenticated;

-- ============================ 7) استكمال قيود سلامة (نموذج البيانات) ============================
-- (أ) صف استهداف الإعلان يجب أن يحدّد بُعداً أضيق من الجامعة (لا صف «جامعة فقط» فارغ).
alter table public.announcement_targets
  drop constraint if exists announcement_targets_not_empty_chk;
alter table public.announcement_targets
  add constraint announcement_targets_not_empty_chk check (
    college_id    is not null or department_id is not null or major_id is not null
    or level_id   is not null or cohort_id     is not null or section_id is not null
  );

-- (ب) مسار ملف المورد يبدأ بمجلد الجامعة (اصطلاح التخزين academic-files/<university_id>/...).
alter table public.resources
  drop constraint if exists resources_storage_path_university_chk;
alter table public.resources
  add constraint resources_storage_path_university_chk
  check (storage_path like university_id::text || '/%');
