-- ============================================================
-- PART 4 -- FROM: 002_academic_structure.sql (chunk 3)
-- ============================================================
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
