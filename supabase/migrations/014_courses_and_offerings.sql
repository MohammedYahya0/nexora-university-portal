-- =============================================================================
-- 014_courses_and_offerings.sql
-- المرحلة الرابعة — المرحلة الفرعية B: المقررات والربط الأكاديمي والطرح.
--
-- الجداول:
--   courses              تعريف المقرر (مرة واحدة).
--   course_major_levels  ربط المقرر بأكثر من تخصص/مستوى (بلا تكرار سجل المقرر).
--   course_offerings     طرح المقرر لتخصص/مستوى/دفعة/شعبة/سنة/فصل.
--
-- المبدأ:
-- - مفاتيح مركّبة تفرض اتساق السلسلة الأكاديمية (لا تخصص من كلية أخرى...).
-- - لا حذف نهائي للمقرر/الطرح (أرشفة)؛ جداول الربط تُحذف تسلسلياً مع أبيها.
-- - القراءة عبر دوال نطاق (SECURITY DEFINER) لتفادي recursion في RLS.
--
-- idempotent: إعادة التشغيل لا تُنشئ تكراراً ولا تُغيّر النتيجة.
-- =============================================================================

-- ============================ تجهيز: قيد مركّب على الفصول ============================
-- مطلوب للمفتاح المركّب (semester_id, academic_year_id) من الطرح. آمن: id فريد أصلاً.
-- idempotent: نُضيف القيد فقط إن لم يكن موجوداً ولا نُسقطه، لأن مفاتيح أجنبية في
-- course_offerings و academic_calendar_events تعتمد على فهرسه، فإسقاطه يفشل عند إعادة
-- التشغيل (2BP01). القيد ثابت لا يتغيّر، فلا حاجة لإعادة إنشائه.
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'semesters_id_year_key'
      and conrelid = 'public.semesters'::regclass
  ) then
    alter table public.semesters
      add constraint semesters_id_year_key unique (id, academic_year_id);
  end if;
end $$;

-- ============================ 1) المقررات ============================
create table if not exists public.courses (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null,
  college_id     uuid,
  code           text not null,
  name_ar        text not null,
  name_en        text,
  description    text,
  credit_hours   numeric(4,1),
  status         text not null default 'active',
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint courses_id_university_key unique (id, university_id),
  constraint courses_university_code_key unique (university_id, code),
  constraint courses_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint courses_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,

  constraint courses_code_len check (char_length(code) between 1 and 20),
  constraint courses_name_ar_len check (char_length(name_ar) between 2 and 200),
  constraint courses_name_en_len check (name_en is null or char_length(name_en) between 2 and 200),
  constraint courses_description_len check (description is null or char_length(description) <= 2000),
  constraint courses_credit_hours_chk check (credit_hours is null or (credit_hours >= 0 and credit_hours <= 30)),
  constraint courses_status_chk check (status in ('active', 'inactive', 'archived'))
);
comment on table public.courses is
  'المقررات — تعريف أساسي لكل جامعة، مع كلية اختيارية. لا حذف نهائي (أرشفة).';
create index if not exists courses_university_idx on public.courses (university_id);
create index if not exists courses_college_idx on public.courses (college_id);
create index if not exists courses_status_idx on public.courses (status);

drop trigger if exists trg_courses_updated_at on public.courses;
create trigger trg_courses_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

-- ============================ 2) ربط المقرر بالتخصص/المستوى ============================
create table if not exists public.course_major_levels (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null,
  major_id    uuid not null,
  level_id    uuid,
  created_at  timestamptz not null default now(),

  constraint course_major_levels_course_fk
    foreign key (course_id) references public.courses (id) on delete cascade,
  constraint course_major_levels_major_fk
    foreign key (major_id) references public.majors (id) on delete cascade,
  constraint course_major_levels_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict
);
comment on table public.course_major_levels is
  'ربط المقرر بتخصص/مستوى (مستوى اختياري = كل مستويات التخصص). يُحذف مع المقرر.';
create unique index if not exists course_major_levels_unique_nolevel
  on public.course_major_levels (course_id, major_id) where level_id is null;
create unique index if not exists course_major_levels_unique_level
  on public.course_major_levels (course_id, major_id, level_id) where level_id is not null;
create index if not exists course_major_levels_course_idx on public.course_major_levels (course_id);
create index if not exists course_major_levels_major_idx on public.course_major_levels (major_id);
create index if not exists course_major_levels_level_idx on public.course_major_levels (level_id);

-- ============================ 3) الطرح ============================
create table if not exists public.course_offerings (
  id               uuid primary key default gen_random_uuid(),
  course_id        uuid not null,
  university_id    uuid not null,
  college_id       uuid not null,
  major_id         uuid not null,
  level_id         uuid not null,
  cohort_id        uuid,
  section_id       uuid,
  academic_year_id uuid not null,
  semester_id      uuid not null,
  instructor_name  text,
  status           text not null default 'active',
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint course_offerings_id_university_key unique (id, university_id),
  constraint course_offerings_course_scope_fk
    foreign key (course_id, university_id) references public.courses (id, university_id) on delete restrict,
  constraint course_offerings_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint course_offerings_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint course_offerings_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint course_offerings_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint course_offerings_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint course_offerings_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,
  constraint course_offerings_year_scope_fk
    foreign key (academic_year_id, university_id) references public.academic_years (id, university_id) on delete restrict,
  constraint course_offerings_semester_scope_fk
    foreign key (semester_id, academic_year_id) references public.semesters (id, academic_year_id) on delete restrict,

  constraint course_offerings_instructor_len
    check (instructor_name is null or char_length(instructor_name) between 2 and 150),
  constraint course_offerings_status_chk check (status in ('active', 'inactive', 'archived'))
);
comment on table public.course_offerings is
  'طرح المقرر: (تخصص/مستوى/دفعة/شعبة اختيارية/سنة/فصل). لا حذف نهائي (أرشفة).';
create unique index if not exists course_offerings_unique_base
  on public.course_offerings (course_id, semester_id, major_id, level_id)
  where cohort_id is null and section_id is null;
create unique index if not exists course_offerings_unique_cohort
  on public.course_offerings (course_id, semester_id, cohort_id)
  where cohort_id is not null and section_id is null;
create unique index if not exists course_offerings_unique_section
  on public.course_offerings (course_id, semester_id, section_id)
  where section_id is not null;
create index if not exists course_offerings_university_idx on public.course_offerings (university_id);
create index if not exists course_offerings_course_idx on public.course_offerings (course_id);
create index if not exists course_offerings_major_level_idx on public.course_offerings (major_id, level_id);
create index if not exists course_offerings_semester_idx on public.course_offerings (semester_id);
create index if not exists course_offerings_cohort_idx on public.course_offerings (cohort_id);
create index if not exists course_offerings_status_idx on public.course_offerings (status);

drop trigger if exists trg_course_offerings_updated_at on public.course_offerings;
create trigger trg_course_offerings_updated_at
  before update on public.course_offerings
  for each row execute function public.set_updated_at();

-- ============================ 4) دوال النطاق ============================
create or replace function public.course_visible(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin()
    or exists (
      select 1 from public.courses c
      where c.id = p_course
        and public.scope_intersects(c.university_id, c.college_id, null, null, null, null, null)
    )
    or exists (
      select 1
      from public.course_major_levels cml
      join public.courses c on c.id = cml.course_id
      where cml.course_id = p_course
        and public.student_matches_scope(
              c.university_id, c.college_id, null, cml.major_id, cml.level_id, null, null)
    );
$$;
comment on function public.course_visible(uuid) is
  'هل يُقرأ المقرر؟ (إداري بنطاقه، أو طالب مرتبط بتخصصه/مستواه).';

create or replace function public.course_manageable(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('courses.manage') and exists (
    select 1 from public.courses c
    where c.id = p_course
      and public.scope_covers(c.university_id, c.college_id, null, null, null, null, null)
  );
$$;
comment on function public.course_manageable(uuid) is
  'هل يُدار المقرر (صلاحية + تغطية نطاق)؟';

create or replace function public.offering_in_scope(p_offering uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1 from public.course_offerings o
    where o.id = p_offering
      and public.scope_intersects(
            o.university_id, o.college_id, null, o.major_id, o.level_id, o.cohort_id, o.section_id)
  );
$$;
comment on function public.offering_in_scope(uuid) is
  'هل يقع الطرح ضمن نطاق المستخدم (إداري/مندوب)؟';

create or replace function public.offering_matches_student(p_offering uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.course_offerings o
    where o.id = p_offering
      and exists (
        select 1
        from public.student_enrollments e
        where e.student_id = auth.uid()
          and e.status = 'active'
          and e.major_id = o.major_id
          and e.level_id = o.level_id
          and (o.cohort_id is null or e.cohort_id = o.cohort_id)
          and (o.section_id is null or e.section_id = o.section_id)
      )
  );
$$;
comment on function public.offering_matches_student(uuid) is
  'هل يطابق الطرح انتساب الطالب الحالي الساري؟';

revoke all on function public.course_visible(uuid) from public, anon, authenticated;
revoke all on function public.course_manageable(uuid) from public, anon, authenticated;
revoke all on function public.offering_in_scope(uuid) from public, anon, authenticated;
revoke all on function public.offering_matches_student(uuid) from public, anon, authenticated;
grant execute on function public.course_visible(uuid) to authenticated;
grant execute on function public.course_manageable(uuid) to authenticated;
grant execute on function public.offering_in_scope(uuid) to authenticated;
grant execute on function public.offering_matches_student(uuid) to authenticated;

-- ============================ 5) RLS ============================
alter table public.courses              enable row level security;
alter table public.course_major_levels  enable row level security;
alter table public.course_offerings     enable row level security;

-- المقررات
drop policy if exists courses_select on public.courses;
create policy courses_select on public.courses
  for select to authenticated
  using (public.course_visible(id));
drop policy if exists courses_insert on public.courses;
create policy courses_insert on public.courses
  for insert to authenticated
  with check (
    public.has_permission('courses.manage')
    and public.scope_covers(university_id, college_id, null, null, null, null, null)
  );
drop policy if exists courses_update on public.courses;
create policy courses_update on public.courses
  for update to authenticated
  using (public.course_manageable(id))
  with check (
    public.has_permission('courses.manage')
    and public.scope_covers(university_id, college_id, null, null, null, null, null)
  );

-- ربط المقرر
drop policy if exists course_major_levels_select on public.course_major_levels;
create policy course_major_levels_select on public.course_major_levels
  for select to authenticated
  using (public.course_visible(course_id));
drop policy if exists course_major_levels_insert on public.course_major_levels;
create policy course_major_levels_insert on public.course_major_levels
  for insert to authenticated
  with check (public.course_manageable(course_id));
drop policy if exists course_major_levels_update on public.course_major_levels;
create policy course_major_levels_update on public.course_major_levels
  for update to authenticated
  using (public.course_manageable(course_id))
  with check (public.course_manageable(course_id));
drop policy if exists course_major_levels_delete on public.course_major_levels;
create policy course_major_levels_delete on public.course_major_levels
  for delete to authenticated
  using (public.course_manageable(course_id));

-- الطرح
drop policy if exists course_offerings_select on public.course_offerings;
create policy course_offerings_select on public.course_offerings
  for select to authenticated
  using (public.offering_in_scope(id) or public.offering_matches_student(id));
drop policy if exists course_offerings_insert on public.course_offerings;
create policy course_offerings_insert on public.course_offerings
  for insert to authenticated
  with check (
    public.has_permission('courses.manage')
    and public.scope_covers(university_id, college_id, null, major_id, level_id, cohort_id, section_id)
  );
drop policy if exists course_offerings_update on public.course_offerings;
create policy course_offerings_update on public.course_offerings
  for update to authenticated
  using (public.offering_in_scope(id))
  with check (
    public.has_permission('courses.manage')
    and public.scope_covers(university_id, college_id, null, major_id, level_id, cohort_id, section_id)
  );

-- ============================ 6) منح الجداول (دفاع في العمق) ============================
revoke all on public.courses             from anon, public;
revoke all on public.course_major_levels from anon, public;
revoke all on public.course_offerings    from anon, public;
grant select, insert, update on public.courses             to authenticated;
grant select, insert, update, delete on public.course_major_levels to authenticated;
grant select, insert, update on public.course_offerings    to authenticated;
