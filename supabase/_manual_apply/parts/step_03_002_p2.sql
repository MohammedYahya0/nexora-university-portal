-- ============================================================
-- PART 3 -- FROM: 002_academic_structure.sql (chunk 2)
-- ============================================================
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
