-- ============================================================
-- PART 8 -- FROM: 004_roles_and_permissions.sql (chunk 2)
-- ============================================================
comment on table public.role_assignments is
  'إسناد الأدوار بنطاق ومدة. لا يكتبها العميل مباشرة — عبر RPC خادمي فقط.';
create index if not exists role_assignments_profile_idx on public.role_assignments (profile_id);
create index if not exists role_assignments_role_idx on public.role_assignments (role_id);
create index if not exists role_assignments_university_idx on public.role_assignments (university_id);

drop trigger if exists trg_role_assignments_updated_at on public.role_assignments;
create trigger trg_role_assignments_updated_at
  before update on public.role_assignments
  for each row execute function public.set_updated_at();

-- ============================ تكليفات المندوبين ============================
create table if not exists public.delegate_assignments (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  role_id        uuid not null references public.roles (id) on delete restrict,
  university_id  uuid not null,
  college_id     uuid,
  department_id  uuid,
  major_id       uuid,
  level_id       uuid,
  cohort_id      uuid,
  section_id     uuid,
  start_date     date not null default current_date,
  end_date       date,
  status         text not null default 'active',
  assigned_by    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint delegate_assignments_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint delegate_assignments_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint delegate_assignments_department_scope_fk
    foreign key (department_id, college_id) references public.departments (id, college_id) on delete restrict,
  constraint delegate_assignments_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint delegate_assignments_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint delegate_assignments_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint delegate_assignments_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint delegate_assignments_dates_chk check (end_date is null or end_date >= start_date),
  constraint delegate_assignments_status_chk check (status in ('active', 'ended', 'revoked', 'archived')),
  constraint delegate_assignments_scope_chain_chk check (
    (department_id is null or college_id is not null) and
    (major_id      is null or college_id is not null) and
    (level_id      is null or major_id   is not null) and
    (cohort_id     is null or level_id   is not null) and
    (section_id    is null or cohort_id  is not null)
  )
);
comment on table public.delegate_assignments is
  'تكليفات المندوبين — نطاق محدد ومدة. عدة مندوبين لنطاق واحد مسموح.';
create index if not exists delegate_assignments_profile_idx on public.delegate_assignments (profile_id);
create index if not exists delegate_assignments_university_idx on public.delegate_assignments (university_id);
create index if not exists delegate_assignments_status_idx on public.delegate_assignments (status);
