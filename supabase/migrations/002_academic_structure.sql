-- =============================================================================
-- 002_academic_structure.sql
-- المرحلة الثانية — الهيكل الأكاديمي.
-- التسلسل: الجامعة ← الكلية ← القسم (اختياري) ← التخصص ← المستوى ← الدفعة ← الشعبة.
-- + السنوات الأكاديمية والفصول الدراسية.
-- لا تُدخل أي بيانات في هذا الترحيل (البيانات في supabase/seed.sql).
-- ملاحظة: هذا الترحيل لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ الجامعات ============================
create table if not exists public.universities (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  code        text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint universities_name_key unique (name),
  constraint universities_code_key unique (code),
  constraint universities_name_len check (char_length(name) between 2 and 150),
  constraint universities_code_len check (char_length(code) between 1 and 20),
  constraint universities_status_chk check (status in ('active', 'inactive', 'archived'))
);
comment on table public.universities is 'الجامعات — جذر النطاق في معمارية تعدد الجامعات.';

drop trigger if exists trg_universities_updated_at on public.universities;
create trigger trg_universities_updated_at
  before update on public.universities
  for each row execute function public.set_updated_at();

-- ============================ الكليات ============================
create table if not exists public.colleges (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null references public.universities (id) on delete restrict,
  name           text not null,
  code           text not null,
  status         text not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint colleges_id_university_key unique (id, university_id),
  constraint colleges_university_name_key unique (university_id, name),
  constraint colleges_university_code_key unique (university_id, code),
  constraint colleges_status_chk check (status in ('active', 'inactive', 'archived')),
  constraint colleges_name_len check (char_length(name) between 2 and 150),
  constraint colleges_code_len check (char_length(code) between 1 and 20)
);
comment on table public.colleges is 'الكليات — تابعة لكلية واحدة، ولا يمكن ربطها بجامعة غير موجودة (FK).';
create index if not exists colleges_university_idx on public.colleges (university_id);

drop trigger if exists trg_colleges_updated_at on public.colleges;
create trigger trg_colleges_updated_at
  before update on public.colleges
  for each row execute function public.set_updated_at();

-- ============================ الأقسام العلمية (اختيارية) ============================
create table if not exists public.departments (
  id          uuid primary key default gen_random_uuid(),
  college_id  uuid not null references public.colleges (id) on delete restrict,
  name        text not null,
  code        text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint departments_id_college_key unique (id, college_id),
  constraint departments_college_name_key unique (college_id, name),
  constraint departments_college_code_key unique (college_id, code),
  constraint departments_status_chk check (status in ('active', 'inactive', 'archived')),
  constraint departments_name_len check (char_length(name) between 2 and 150),
  constraint departments_code_len check (char_length(code) between 1 and 20)
);
comment on table public.departments is
  'الأقسام العلمية (اختيارية). لا تُدخل أقسام تجريبية — الأسماء تُعتمد من المالك.';
create index if not exists departments_college_idx on public.departments (college_id);

drop trigger if exists trg_departments_updated_at on public.departments;
create trigger trg_departments_updated_at
  before update on public.departments
  for each row execute function public.set_updated_at();

-- ============================ التخصصات ============================
create table if not exists public.majors (
  id             uuid primary key default gen_random_uuid(),
  college_id     uuid not null,
  department_id  uuid,
  name           text not null,
  code           text not null,
  status         text not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint majors_college_fk
    foreign key (college_id) references public.colleges (id) on delete restrict,
  -- يضمن أن القسم (إن وُجد) يتبع الكلية نفسها:
  constraint majors_department_same_college_fk
    foreign key (department_id, college_id)
    references public.departments (id, college_id) on delete restrict,
  constraint majors_id_college_key unique (id, college_id),
  constraint majors_college_name_key unique (college_id, name),
  constraint majors_college_code_key unique (college_id, code),
  constraint majors_status_chk check (status in ('active', 'inactive', 'archived')),
  constraint majors_name_len check (char_length(name) between 2 and 150),
  constraint majors_code_len check (char_length(code) between 1 and 20)
);
comment on table public.majors is
  'التخصصات — تحت كلية، مع قسم اختياري من الكلية نفسها (يُفرض بمفتاح مركّب).';
create index if not exists majors_college_idx on public.majors (college_id);
create index if not exists majors_department_idx on public.majors (department_id);

drop trigger if exists trg_majors_updated_at on public.majors;
create trigger trg_majors_updated_at
  before update on public.majors
  for each row execute function public.set_updated_at();

-- ============================ المستويات الدراسية ============================
create table if not exists public.levels (
  id          uuid primary key default gen_random_uuid(),
  major_id    uuid not null references public.majors (id) on delete restrict,
  ordinal     integer not null,
  name        text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint levels_id_major_key unique (id, major_id),
  constraint levels_major_ordinal_key unique (major_id, ordinal),
  constraint levels_major_name_key unique (major_id, name),
  constraint levels_ordinal_chk check (ordinal > 0),
  constraint levels_status_chk check (status in ('active', 'inactive', 'archived')),
  constraint levels_name_len check (char_length(name) between 1 and 100)
);
comment on table public.levels is
  'المستويات الدراسية داخل التخصص. العدد غير مثبّت برمجياً (ordinal قابل للزيادة).';
create index if not exists levels_major_idx on public.levels (major_id);

drop trigger if exists trg_levels_updated_at on public.levels;
create trigger trg_levels_updated_at
  before update on public.levels
  for each row execute function public.set_updated_at();

-- ============================ الدفعات ============================
-- القرار المعتمد: الدفعة لكل مستوى (لا تنتقل بين المستويات).
create table if not exists public.cohorts (
  id          uuid primary key default gen_random_uuid(),
  level_id    uuid not null references public.levels (id) on delete restrict,
  name        text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint cohorts_id_level_key unique (id, level_id),
  constraint cohorts_level_name_key unique (level_id, name),
  constraint cohorts_status_chk check (status in ('active', 'closed', 'archived')),
  constraint cohorts_name_len check (char_length(name) between 1 and 100)
);
comment on table public.cohorts is
  'الدفعات — دفعة لكل مستوى (قرار المالك 2026-11-16). لا تُستخدم التسمية بديلاً عن المعرف.';
create index if not exists cohorts_level_idx on public.cohorts (level_id);

drop trigger if exists trg_cohorts_updated_at on public.cohorts;
create trigger trg_cohorts_updated_at
  before update on public.cohorts
  for each row execute function public.set_updated_at();

-- ============================ الشعب ============================
create table if not exists public.sections (
  id          uuid primary key default gen_random_uuid(),
  cohort_id   uuid not null references public.cohorts (id) on delete restrict,
  code        text not null,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint sections_id_cohort_key unique (id, cohort_id),
  constraint sections_cohort_code_key unique (cohort_id, code),
  constraint sections_status_chk check (status in ('active', 'inactive', 'archived')),
  constraint sections_code_len check (char_length(code) between 1 and 20)
);
comment on table public.sections is
  'الشعب — اختيارية. لا تُدخل شعب تجريبية (لا A/B ولا أرقام) دون اعتماد المالك.';
create index if not exists sections_cohort_idx on public.sections (cohort_id);

drop trigger if exists trg_sections_updated_at on public.sections;
create trigger trg_sections_updated_at
  before update on public.sections
  for each row execute function public.set_updated_at();

-- ============================ السنوات الأكاديمية ============================
create table if not exists public.academic_years (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null references public.universities (id) on delete restrict,
  label          text not null,
  start_date     date not null,
  end_date       date not null,
  status         text not null default 'planned',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint academic_years_id_university_key unique (id, university_id),
  constraint academic_years_university_label_key unique (university_id, label),
  constraint academic_years_dates_chk check (end_date >= start_date),
  constraint academic_years_status_chk check (status in ('planned', 'open', 'closed', 'archived')),
  constraint academic_years_label_len check (char_length(label) between 1 and 50)
);
comment on table public.academic_years is
  'السنوات الأكاديمية — لكل جامعة. لا تواريخ مُخترعة؛ تُدخل من المالك.';
create index if not exists academic_years_university_idx on public.academic_years (university_id);

-- منع تداخل السنوات زمنياً داخل الجامعة نفسها:
alter table public.academic_years
  drop constraint if exists academic_years_no_overlap;
alter table public.academic_years
  add constraint academic_years_no_overlap
  exclude using gist (
    university_id with =,
    daterange(start_date, end_date, '[]') with &&
  );

drop trigger if exists trg_academic_years_updated_at on public.academic_years;
create trigger trg_academic_years_updated_at
  before update on public.academic_years
  for each row execute function public.set_updated_at();

-- ============================ الفصول الدراسية ============================
create table if not exists public.semesters (
  id                uuid primary key default gen_random_uuid(),
  academic_year_id  uuid not null references public.academic_years (id) on delete restrict,
  label             text not null,
  start_date        date not null,
  end_date          date not null,
  status            text not null default 'planned',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint semesters_year_label_key unique (academic_year_id, label),
  constraint semesters_dates_chk check (end_date >= start_date),
  constraint semesters_status_chk check (status in ('planned', 'open', 'closed', 'archived')),
  constraint semesters_label_len check (char_length(label) between 1 and 50)
);
comment on table public.semesters is
  'الفصول الدراسية — تابعة لسنة أكاديمية. لا تداخل زمني داخل السنة نفسها.';
create index if not exists semesters_year_idx on public.semesters (academic_year_id);

-- منع تداخل الفصول زمنياً داخل السنة نفسها:
alter table public.semesters
  drop constraint if exists semesters_no_overlap;
alter table public.semesters
  add constraint semesters_no_overlap
  exclude using gist (
    academic_year_id with =,
    daterange(start_date, end_date, '[]') with &&
  );

drop trigger if exists trg_semesters_updated_at on public.semesters;
create trigger trg_semesters_updated_at
  before update on public.semesters
  for each row execute function public.set_updated_at();
