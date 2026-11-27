-- ============================================================
-- FILE: 001_extensions_and_helpers.sql
-- ============================================================
-- =============================================================================
-- 001_extensions_and_helpers.sql
-- المرحلة الثانية — الإضافات والدوال المساعدة المشتركة.
-- المرجع: docs/phase-2/02-data-dictionary.md
-- ملاحظة: هذا الترحيل لم يُشغَّل بعد (لا توجد بيئة قاعدة بيانات). غير مُتحقَّق منه.
-- =============================================================================

-- امتدادات مطلوبة -------------------------------------------------------------
-- pgcrypto: gen_random_uuid (متوفّر أصلاً في PostgreSQL 13+، لكن نضمنه).
create extension if not exists "pgcrypto" with schema extensions;
-- citext: مقارنات نصية غير حسّاسة لحالة الأحرف (للرموز/الأسماء).
create extension if not exists "citext" with schema extensions;
-- btree_gist: مطلوب لقيود الاستبعاد (منع تداخل الفترات الزمنية) على أعمدة UUID.
create extension if not exists "btree_gist" with schema extensions;

-- دالة تحديث updated_at --------------------------------------------------------
-- تُستدعى من Trigger BEFORE UPDATE على كل جدول قابل للتحديث.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'تحديث عمود updated_at تلقائياً عند كل تعديل.';


-- ============================================================
-- FILE: 002_academic_structure.sql
-- ============================================================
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


-- ============================================================
-- FILE: 003_auth_profiles.sql
-- ============================================================
-- =============================================================================
-- 003_auth_profiles.sql
-- المرحلة الثانية — الهوية والملف الشخصي وسجل الطالب.
-- المصادقة عبر Supabase Auth (auth.users). لا نخزّن كلمات مرور في جداول التطبيق.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ الملف الشخصي ============================
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  phone       text,
  status      text not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_full_name_len check (char_length(full_name) between 1 and 120),
  constraint profiles_phone_len check (phone is null or char_length(phone) <= 20),
  constraint profiles_status_chk check (status in ('active', 'pending', 'suspended', 'disabled'))
);
comment on table public.profiles is
  'الملف الشخصي — مرتبط 1:1 بـ auth.users. لا يحتوي أي بيانات مصادقة.';

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ============================ سجل الطالب ============================
-- القرار المعتمد: جدول students مستقل (1:1 مع profiles).
create table if not exists public.students (
  id              uuid primary key references public.profiles (id) on delete cascade,
  student_number  text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint students_student_number_key unique (student_number),
  constraint students_student_number_len check (
    student_number is null or char_length(student_number) between 1 and 40
  )
);
comment on table public.students is
  'سجل الطالب الجامعي — الرقم الجامعي (صيغته تُعتمد لاحقاً من المالك).';

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- ============================ إنشاء الملف الشخصي تلقائياً ============================
-- عند إنشاء مستخدم جديد في auth.users، يُنشأ له ملف شخصي مطابق.
-- الاسم: من الميتاداتا إن وُجدت، وإلا من الجزء المحلي من البريد (لا اختراع أسماء).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'مستخدم'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

comment on function public.handle_new_user() is
  'ينشئ صفاً في profiles عند تسجيل مستخدم جديد. SECURITY DEFINER مع search_path ثابت.';

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ============================================================
-- FILE: 004_roles_and_permissions.sql
-- ============================================================
-- =============================================================================
-- 004_roles_and_permissions.sql
-- المرحلة الثانية — الأدوار والصلاحيات (RBAC).
-- الجداول فقط؛ صفوف الأدوار/الصلاحيات تُدخل في supabase/seed.sql.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ الأدوار ============================
create table if not exists public.roles (
  id           uuid primary key default gen_random_uuid(),
  key          text not null,
  name_ar      text not null,
  description  text,
  is_system    boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint roles_key_unique unique (key),
  constraint roles_key_chk check (key ~ '^[a-z][a-z0-9_]*$')
);
comment on table public.roles is
  'الأدوار المرجعية: system_admin, university_admin, college_admin, delegate, student.';

drop trigger if exists trg_roles_updated_at on public.roles;
create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

-- ============================ الصلاحيات ============================
create table if not exists public.permissions (
  id           uuid primary key default gen_random_uuid(),
  key          text not null,
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint permissions_key_unique unique (key),
  constraint permissions_key_chk check (key ~ '^[a-z][a-z0-9_.]*$')
);
comment on table public.permissions is
  'الصلاحيات الذرّية (Least Privilege): academic.read, students.update, delegates.assign ...';

drop trigger if exists trg_permissions_updated_at on public.permissions;
create trigger trg_permissions_updated_at
  before update on public.permissions
  for each row execute function public.set_updated_at();

-- ============================ ربط الأدوار بالصلاحيات ============================
create table if not exists public.role_permissions (
  role_id        uuid not null references public.roles (id) on delete cascade,
  permission_id  uuid not null references public.permissions (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (role_id, permission_id)
);
comment on table public.role_permissions is 'مصفوفة الأدوار × الصلاحيات.';

-- ============================ إسناد الأدوار (نطاق + مدة) ============================
-- النطاق: أعمدة FK اختيارية تشكّل سلسلة أكاديمية متصلة (قيد CHECK أدناه)،
-- ومفاتيح مركّبة تضمن عدم خلط النطاقات بين الجامعات/الكليات.
create table if not exists public.role_assignments (
  id             uuid primary key default gen_random_uuid(),
  profile_id     uuid not null references public.profiles (id) on delete cascade,
  role_id        uuid not null references public.roles (id) on delete restrict,
  university_id  uuid,
  college_id     uuid,
  department_id  uuid,
  major_id       uuid,
  level_id       uuid,
  cohort_id      uuid,
  section_id     uuid,
  start_date     date,
  end_date       date,
  status         text not null default 'active',
  granted_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint role_assignments_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint role_assignments_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint role_assignments_department_scope_fk
    foreign key (department_id, college_id) references public.departments (id, college_id) on delete restrict,
  constraint role_assignments_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint role_assignments_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint role_assignments_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint role_assignments_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint role_assignments_dates_chk check (end_date is null or start_date is null or end_date >= start_date),
  constraint role_assignments_status_chk check (status in ('active', 'ended', 'revoked', 'archived')),
  -- سلسلة النطاق متصلة: كل مستوى حاضر يقتضي وجود أصله.
  constraint role_assignments_scope_chain_chk check (
    (college_id    is null or university_id is not null) and
    (department_id is null or college_id    is not null) and
    (major_id      is null or college_id    is not null) and
    (level_id      is null or major_id      is not null) and
    (cohort_id     is null or level_id      is not null) and
    (section_id    is null or cohort_id     is not null)
  )
);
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

drop trigger if exists trg_delegate_assignments_updated_at on public.delegate_assignments;
create trigger trg_delegate_assignments_updated_at
  before update on public.delegate_assignments
  for each row execute function public.set_updated_at();


-- ============================================================
-- FILE: 005_student_enrollments.sql
-- ============================================================
-- =============================================================================
-- 005_student_enrollments.sql
-- المرحلة الثانية — الانتساب الأكاديمي التاريخي.
-- يحافظ على تاريخ انتقالات الطالب: لا استبدال صامت، ولا حذف نهائي.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

create table if not exists public.student_enrollments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  major_id    uuid not null,
  level_id    uuid not null,
  cohort_id   uuid not null,
  section_id  uuid,
  start_date  date not null default current_date,
  end_date    date,
  status      text not null default 'active',
  reason      text,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- التخصص:
  constraint student_enrollments_major_fk
    foreign key (major_id) references public.majors (id) on delete restrict,
  -- ضمان أن المستوى يتبع التخصص، والدفعة تتبع المستوى، والشعبة تتبع الدفعة:
  constraint student_enrollments_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint student_enrollments_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint student_enrollments_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint student_enrollments_dates_chk check (end_date is null or end_date >= start_date),
  constraint student_enrollments_status_chk
    check (status in ('active', 'ended', 'transferred', 'graduated', 'withdrawn')),
  constraint student_enrollments_reason_len check (reason is null or char_length(reason) <= 300),
  -- انتساب منتهٍ يجب أن يحمل تاريخ نهاية؛ وانتساب سارٍ لا يحمله.
  constraint student_enrollments_status_dates_chk check (
    (status = 'active' and end_date is null) or
    (status <> 'active' and end_date is not null)
  )
);
comment on table public.student_enrollments is
  'الانتساب الأكاديمي التاريخي. عند الترقية/النقل يُغلق السجل السابق ويُنشأ جديد.';

-- لا يملك الطالب أكثر من انتساب واحد سارٍ في الوقت نفسه.
create unique index if not exists student_enrollments_one_active
  on public.student_enrollments (student_id)
  where status = 'active';

create index if not exists student_enrollments_student_idx on public.student_enrollments (student_id);
create index if not exists student_enrollments_major_idx on public.student_enrollments (major_id);
create index if not exists student_enrollments_level_idx on public.student_enrollments (level_id);
create index if not exists student_enrollments_cohort_idx on public.student_enrollments (cohort_id);
create index if not exists student_enrollments_status_idx on public.student_enrollments (status);

drop trigger if exists trg_student_enrollments_updated_at on public.student_enrollments;
create trigger trg_student_enrollments_updated_at
  before update on public.student_enrollments
  for each row execute function public.set_updated_at();


-- ============================================================
-- FILE: 006_audit_logs.sql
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


-- ============================================================
-- FILE: 007_security_helpers.sql
-- ============================================================
-- =============================================================================
-- 007_security_helpers.sql
-- المرحلة الثانية — دوال الأمان والصلاحيات وإجراءات RPC الآمنة.
-- كل الدوال هنا SECURITY DEFINER مع search_path ثابت، وتتحقق من هوية المنفذ.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ هوية المستخدم ============================
create or replace function public.current_profile_id()
returns uuid
language sql
stable
as $$
  select auth.uid();
$$;
comment on function public.current_profile_id() is 'معرّف المستخدم الحالي من الجلسة.';

-- ============================ مدير النظام ============================
create or replace function public.is_system_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.role_assignments ra
    join public.roles r on r.id = ra.role_id
    where ra.profile_id = auth.uid()
      and r.key = 'system_admin'
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
  );
$$;
comment on function public.is_system_admin() is 'هل المستخدم الحالي مدير نظام بدور سارٍ؟';

-- ============================ فحص الصلاحية ============================
create or replace function public.has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from public.role_assignments ra
      join public.role_permissions rp on rp.role_id = ra.role_id
      join public.permissions p on p.id = rp.permission_id
      where ra.profile_id = auth.uid()
        and ra.status = 'active'
        and (ra.start_date is null or ra.start_date <= current_date)
        and (ra.end_date is null or ra.end_date >= current_date)
        and p.key = p_key
    )
    or exists (
      select 1
      from public.delegate_assignments da
      join public.role_permissions rp on rp.role_id = da.role_id
      join public.permissions p on p.id = rp.permission_id
      where da.profile_id = auth.uid()
        and da.status = 'active'
        and da.start_date <= current_date
        and (da.end_date is null or da.end_date >= current_date)
        and p.key = p_key
    );
$$;
comment on function public.has_permission(text) is
  'هل يملك المستخدم الصلاحية عبر أي دور سارٍ (بما يشمل تكليفات المندوبين)؟';

-- ============================ فحص النطاق ============================
-- يعيد true إذا كان للمستخدم تكليف سارٍ نطاقه هو النطاق المطلوب أو أحد أسلافه.
create or replace function public.can_access_scope(
  p_university uuid default null,
  p_college    uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.role_assignments ra
    where ra.profile_id = auth.uid()
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
      and (p_university is null or ra.university_id = p_university)
      and (ra.college_id is null or ra.college_id = p_college)
      and (ra.major_id  is null or ra.major_id  = p_major)
      and (ra.level_id  is null or ra.level_id  = p_level)
      and (ra.cohort_id is null or ra.cohort_id = p_cohort)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id is null or da.college_id = p_college)
      and (da.major_id  is null or da.major_id  = p_major)
      and (da.level_id  is null or da.level_id  = p_level)
      and (da.cohort_id is null or da.cohort_id = p_cohort)
  );
$$;
comment on function public.can_access_scope is
  'هل يغطي تكليف المستخدم النطاق المطلوب (أو أحد أسلافه)؟';

-- مغلّفات مريحة تُحلّ السلسلة الأكاديمية من المعرّف.
create or replace function public.can_access_university(p_university uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := p_university);
$$;

create or replace function public.can_access_college(p_college uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := c.university_id, p_college := c.id)
  from public.colleges c where c.id = p_college;
$$;

create or replace function public.can_access_major(p_major uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id)
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = p_major;
$$;

create or replace function public.can_access_level(p_level uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id, p_level := l.id)
  from public.levels l
    join public.majors m on m.id = l.major_id
    join public.colleges c on c.id = m.college_id
  where l.id = p_level;
$$;

create or replace function public.can_access_cohort(p_cohort uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(
    p_university := c.university_id, p_college := m.college_id, p_major := m.id,
    p_level := l.id, p_cohort := co.id)
  from public.cohorts co
    join public.levels l on l.id = co.level_id
    join public.majors m on m.id = l.major_id
    join public.colleges c on c.id = m.college_id
  where co.id = p_cohort;
$$;

-- هل يملك المستخدم الوصول إلى بيانات هذا الطالب؟ (نفسه، أو نطاق انتسابه السارٍ، أو مدير نظام)
create or replace function public.can_access_student(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_student = auth.uid()
    or public.is_system_admin()
    or exists (
      select 1
      from public.student_enrollments e
      join public.levels l on l.id = e.level_id
      join public.majors m on m.id = e.major_id
      join public.colleges c on c.id = m.college_id
      where e.student_id = p_student
        and e.status = 'active'
        and public.can_access_scope(
          p_university := c.university_id, p_college := m.college_id,
          p_major := m.id, p_level := l.id, p_cohort := e.cohort_id)
    );
$$;
comment on function public.can_access_student(uuid) is
  'هل يحق للمستخدم قراءة بيانات الطالب (نفسه أو ضمن نطاق تكليفه)؟';

-- ============================ RPC: إسناد دور ============================
-- إسناد الأدوار الإدارية يتطلب مدير نظام (منع التصعيد الذاتي).
create or replace function public.assign_role(
  p_profile_id    uuid,
  p_role_key      text,
  p_university_id uuid default null,
  p_college_id    uuid default null,
  p_major_id      uuid default null,
  p_level_id      uuid default null,
  p_cohort_id     uuid default null,
  p_start_date    date default current_date,
  p_end_date      date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_id uuid;
  v_id      uuid;
begin
  if not public.is_system_admin() then
    raise exception 'غير مصرّح: إسناد الأدوار يتطلب صلاحية مدير النظام.' using errcode = '42501';
  end if;

  select id into v_role_id from public.roles where key = p_role_key;
  if v_role_id is null then
    raise exception 'دور غير معروف: %', p_role_key using errcode = '22023';
  end if;

  insert into public.role_assignments (
    profile_id, role_id, university_id, college_id, major_id, level_id, cohort_id,
    start_date, end_date, granted_by
  ) values (
    p_profile_id, v_role_id, p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id,
    p_start_date, p_end_date, auth.uid()
  ) returning id into v_id;

  perform public.write_audit_log(
    'role.assign', 'role_assignment', v_id, null,
    jsonb_build_object('role_key', p_role_key, 'profile_id', p_profile_id),
    p_university_id
  );
  return v_id;
end;
$$;

-- ============================ RPC: تعيين مندوب ============================
create or replace function public.assign_delegate(
  p_profile_id    uuid,
  p_university_id uuid,
  p_college_id    uuid default null,
  p_major_id      uuid default null,
  p_level_id      uuid default null,
  p_cohort_id     uuid default null,
  p_start_date    date default current_date,
  p_end_date      date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_id uuid;
  v_id      uuid;
begin
  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.assign')
      and public.can_access_scope(p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id)
    )
  ) then
    raise exception 'غير مصرّح: تعيين مندوب خارج نطاقك أو بدون صلاحية.' using errcode = '42501';
  end if;

  select id into v_role_id from public.roles where key = 'delegate';
  if v_role_id is null then
    raise exception 'دور المندوب غير معرّف.' using errcode = '22023';
  end if;

  insert into public.delegate_assignments (
    profile_id, role_id, university_id, college_id, major_id, level_id, cohort_id,
    start_date, end_date, assigned_by
  ) values (
    p_profile_id, v_role_id, p_university_id, p_college_id, p_major_id, p_level_id, p_cohort_id,
    p_start_date, p_end_date, auth.uid()
  ) returning id into v_id;

  perform public.write_audit_log(
    'delegate.assign', 'delegate_assignment', v_id, null,
    jsonb_build_object('profile_id', p_profile_id, 'university_id', p_university_id),
    p_university_id
  );
  return v_id;
end;
$$;

-- ============================ RPC: إنهاء تكليف مندوب ============================
create or replace function public.revoke_delegate(p_assignment_id uuid, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.delegate_assignments%rowtype;
begin
  select * into v_row from public.delegate_assignments where id = p_assignment_id;
  if not found then
    raise exception 'التكليف غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (
      public.has_permission('delegates.revoke')
      and public.can_access_scope(v_row.university_id, v_row.college_id, v_row.major_id, v_row.level_id, v_row.cohort_id)
    )
  ) then
    raise exception 'غير مصرّح بإنهاء هذا التكليف.' using errcode = '42501';
  end if;

  update public.delegate_assignments
    set status = 'revoked',
        end_date = coalesce(end_date, current_date)
  where id = p_assignment_id;

  perform public.write_audit_log(
    'delegate.revoke', 'delegate_assignment', p_assignment_id,
    jsonb_build_object('status', v_row.status),
    jsonb_build_object('status', 'revoked', 'reason', p_reason),
    v_row.university_id
  );
end;
$$;

-- ============================ RPC: انتساب/ترقية/نقل طالب ============================
-- يغلق الانتساب السارٍ (إن وُجد) ويُنشئ انتساباً جديداً — داخل معاملة واحدة.
create or replace function public.set_student_enrollment(
  p_student_id  uuid,
  p_major_id    uuid,
  p_level_id    uuid,
  p_cohort_id   uuid,
  p_section_id  uuid default null,
  p_reason      text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_university uuid;
  v_college    uuid;
  v_new_id     uuid;
  v_prev       public.student_enrollments%rowtype;
begin
  -- حل النطاق للتخصص المستهدف:
  select c.university_id, m.college_id into v_university, v_college
  from public.majors m join public.colleges c on c.id = m.college_id
  where m.id = p_major_id;

  if v_university is null then
    raise exception 'التخصص غير موجود.' using errcode = 'P0002';
  end if;

  if not (
    public.is_system_admin()
    or (public.has_permission('students.enrollment.manage')
        and public.can_access_scope(v_university, v_college, p_major_id, p_level_id, p_cohort_id))
  ) then
    raise exception 'غير مصرّح بإدارة انتساب هذا الطالب.' using errcode = '42501';
  end if;

  -- إغلاق الانتساب السارٍ إن وُجد:
  select * into v_prev from public.student_enrollments
    where student_id = p_student_id and status = 'active';

  if found then
    update public.student_enrollments
      set status = 'transferred',
          end_date = current_date,
          reason = coalesce(p_reason, reason)
    where id = v_prev.id;
  end if;

  insert into public.student_enrollments (
    student_id, major_id, level_id, cohort_id, section_id, status, created_by
  ) values (
    p_student_id, p_major_id, p_level_id, p_cohort_id, p_section_id, 'active', auth.uid()
  ) returning id into v_new_id;

  perform public.write_audit_log(
    'enrollment.set', 'student_enrollment', v_new_id,
    case when v_prev.id is null then null
         else jsonb_build_object('previous_enrollment_id', v_prev.id, 'previous_status', v_prev.status) end,
    jsonb_build_object('student_id', p_student_id, 'major_id', p_major_id,
                       'level_id', p_level_id, 'cohort_id', p_cohort_id, 'section_id', p_section_id),
    v_university
  );
  return v_new_id;
end;
$$;

comment on function public.set_student_enrollment is
  'انتساب/ترقية/نقل طالب: يغلق السابق ويُنشئ جديداً في معاملة واحدة، مع تسجيل العملية.';


-- ============================================================
-- FILE: 008_enable_rls_and_policies.sql
-- ============================================================
-- =============================================================================
-- 008_enable_rls_and_policies.sql
-- المرحلة الثانية — تفعيل RLS وسياسات الوصول لكل جدول.
-- المبدأ: Least Privilege. لا سياسة DELETE على أي جدول (منع الحذف النهائي).
-- الجداول الحساسة (role_assignments, delegate_assignments, student_enrollments)
-- لا تُكتب مباشرة من العميل — فقط عبر RPC في 007.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ دوال مساعدة إضافية ============================
create or replace function public.can_access_academic_year(p_year uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := y.university_id)
  from public.academic_years y where y.id = p_year;
$$;

create or replace function public.can_access_semester(p_semester uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.can_access_scope(p_university := y.university_id)
  from public.semesters s join public.academic_years y on y.id = s.academic_year_id
  where s.id = p_semester;
$$;

-- حماية: منع تغيير حالة الملف الشخصي من غير المخوّلين (يمنع التصعيد الذاتي).
create or replace function public.guard_profile_status()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status
     and not (public.is_system_admin() or public.has_permission('students.update')) then
    raise exception 'غير مصرّح بتغيير حالة الحساب.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_status on public.profiles;
create trigger trg_guard_profile_status
  before update on public.profiles
  for each row execute function public.guard_profile_status();

-- ============================ تفعيل RLS ============================
alter table public.universities        enable row level security;
alter table public.colleges            enable row level security;
alter table public.departments         enable row level security;
alter table public.majors              enable row level security;
alter table public.levels              enable row level security;
alter table public.cohorts             enable row level security;
alter table public.sections            enable row level security;
alter table public.academic_years      enable row level security;
alter table public.semesters           enable row level security;
alter table public.profiles            enable row level security;
alter table public.students            enable row level security;
alter table public.roles               enable row level security;
alter table public.permissions         enable row level security;
alter table public.role_permissions    enable row level security;
alter table public.role_assignments    enable row level security;
alter table public.delegate_assignments enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.audit_logs          enable row level security;

-- ============================ الجامعات ============================
drop policy if exists universities_select on public.universities;
create policy universities_select on public.universities
  for select to authenticated
  using (public.is_system_admin() or public.can_access_university(id));
drop policy if exists universities_insert on public.universities;
create policy universities_insert on public.universities
  for insert to authenticated with check (public.is_system_admin());
drop policy if exists universities_update on public.universities;
create policy universities_update on public.universities
  for update to authenticated
  using (public.is_system_admin()) with check (public.is_system_admin());

-- ============================ الكليات ============================
drop policy if exists colleges_select on public.colleges;
create policy colleges_select on public.colleges
  for select to authenticated
  using (public.is_system_admin() or public.can_access_college(id));
drop policy if exists colleges_insert on public.colleges;
create policy colleges_insert on public.colleges
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_university(university_id));
drop policy if exists colleges_update on public.colleges;
create policy colleges_update on public.colleges
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_college(id))
  with check (public.has_permission('academic.update') and public.can_access_college(id)
              and public.can_access_university(university_id));

-- ============================ الأقسام ============================
drop policy if exists departments_select on public.departments;
create policy departments_select on public.departments
  for select to authenticated
  using (public.is_system_admin() or public.can_access_college(college_id));
drop policy if exists departments_insert on public.departments;
create policy departments_insert on public.departments
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_college(college_id));
drop policy if exists departments_update on public.departments;
create policy departments_update on public.departments
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_college(college_id))
  with check (public.has_permission('academic.update') and public.can_access_college(college_id));

-- ============================ التخصصات ============================
drop policy if exists majors_select on public.majors;
create policy majors_select on public.majors
  for select to authenticated
  using (public.is_system_admin() or public.can_access_major(id));
drop policy if exists majors_insert on public.majors;
create policy majors_insert on public.majors
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_college(college_id));
drop policy if exists majors_update on public.majors;
create policy majors_update on public.majors
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_major(id))
  with check (public.has_permission('academic.update') and public.can_access_major(id)
              and public.can_access_college(college_id));

-- ============================ المستويات ============================
drop policy if exists levels_select on public.levels;
create policy levels_select on public.levels
  for select to authenticated
  using (public.is_system_admin() or public.can_access_level(id));
drop policy if exists levels_insert on public.levels;
create policy levels_insert on public.levels
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_major(major_id));
drop policy if exists levels_update on public.levels;
create policy levels_update on public.levels
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_level(id))
  with check (public.has_permission('academic.update') and public.can_access_level(id)
              and public.can_access_major(major_id));

-- ============================ الدفعات ============================
drop policy if exists cohorts_select on public.cohorts;
create policy cohorts_select on public.cohorts
  for select to authenticated
  using (public.is_system_admin() or public.can_access_cohort(id));
drop policy if exists cohorts_insert on public.cohorts;
create policy cohorts_insert on public.cohorts
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_level(level_id));
drop policy if exists cohorts_update on public.cohorts;
create policy cohorts_update on public.cohorts
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_cohort(id))
  with check (public.has_permission('academic.update') and public.can_access_cohort(id)
              and public.can_access_level(level_id));

-- ============================ الشعب ============================
drop policy if exists sections_select on public.sections;
create policy sections_select on public.sections
  for select to authenticated
  using (public.is_system_admin() or public.can_access_cohort(cohort_id));
drop policy if exists sections_insert on public.sections;
create policy sections_insert on public.sections
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_cohort(cohort_id));
drop policy if exists sections_update on public.sections;
create policy sections_update on public.sections
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_cohort(cohort_id))
  with check (public.has_permission('academic.update') and public.can_access_cohort(cohort_id));

-- ============================ السنوات والفصول ============================
drop policy if exists academic_years_select on public.academic_years;
create policy academic_years_select on public.academic_years
  for select to authenticated
  using (public.is_system_admin() or public.can_access_university(university_id));
drop policy if exists academic_years_insert on public.academic_years;
create policy academic_years_insert on public.academic_years
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_university(university_id));
drop policy if exists academic_years_update on public.academic_years;
create policy academic_years_update on public.academic_years
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_university(university_id))
  with check (public.has_permission('academic.update') and public.can_access_university(university_id));

drop policy if exists semesters_select on public.semesters;
create policy semesters_select on public.semesters
  for select to authenticated
  using (public.is_system_admin() or public.can_access_academic_year(academic_year_id));
drop policy if exists semesters_insert on public.semesters;
create policy semesters_insert on public.semesters
  for insert to authenticated
  with check (public.has_permission('academic.create') and public.can_access_academic_year(academic_year_id));
drop policy if exists semesters_update on public.semesters;
create policy semesters_update on public.semesters
  for update to authenticated
  using (public.has_permission('academic.update') and public.can_access_academic_year(academic_year_id))
  with check (public.has_permission('academic.update') and public.can_access_academic_year(academic_year_id));

-- ============================ الملفات الشخصية ============================
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_system_admin() or public.can_access_student(id));
-- يسمح للمستخدم بتحديث ملفه الشخصي؛ تغيير الحالة محمي بالـTrigger أعلاه.
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_system_admin())
  with check (id = auth.uid() or public.is_system_admin());

-- ============================ سجل الطالب ============================
drop policy if exists students_select on public.students;
create policy students_select on public.students
  for select to authenticated
  using (id = auth.uid() or public.is_system_admin() or public.can_access_student(id));
drop policy if exists students_update on public.students;
create policy students_update on public.students
  for update to authenticated
  using (public.has_permission('students.update') and public.can_access_student(id))
  with check (public.has_permission('students.update') and public.can_access_student(id));

-- ============================ الأدوار والصلاحيات (كتالوج للقراءة فقط) ============================
drop policy if exists roles_select on public.roles;
create policy roles_select on public.roles
  for select to authenticated using (true);
drop policy if exists permissions_select on public.permissions;
create policy permissions_select on public.permissions
  for select to authenticated using (true);
drop policy if exists role_permissions_select on public.role_permissions;
create policy role_permissions_select on public.role_permissions
  for select to authenticated using (true);

-- ============================ الإسناد والتكليفات (قراءة فقط من العميل) ============================
drop policy if exists role_assignments_select on public.role_assignments;
create policy role_assignments_select on public.role_assignments
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.is_system_admin()
    or public.can_access_scope(university_id, college_id, major_id, level_id, cohort_id)
  );
-- لا سياسات INSERT/UPDATE/DELETE: الكتابة عبر RPC (assign_role) فقط.

drop policy if exists delegate_assignments_select on public.delegate_assignments;
create policy delegate_assignments_select on public.delegate_assignments
  for select to authenticated
  using (
    profile_id = auth.uid()
    or public.is_system_admin()
    or public.can_access_scope(university_id, college_id, major_id, level_id, cohort_id)
  );
-- لا سياسات كتابة مباشرة.

-- ============================ الانتساب الأكاديمي (قراءة فقط من العميل) ============================
drop policy if exists student_enrollments_select on public.student_enrollments;
create policy student_enrollments_select on public.student_enrollments
  for select to authenticated
  using (public.can_access_student(student_id));
-- لا سياسات كتابة مباشرة: عبر RPC (set_student_enrollment).

-- ============================ سجل التدقيق ============================
drop policy if exists audit_logs_select on public.audit_logs;
create policy audit_logs_select on public.audit_logs
  for select to authenticated
  using (public.is_system_admin() or public.has_permission('audit.read'));
-- لا سياسات INSERT/UPDATE/DELETE: الكتابة عبر write_audit_log (SECURITY DEFINER) فقط.


-- ============================================================
-- FILE: 009_storage_policies.sql
-- ============================================================
-- =============================================================================
-- 009_storage_policies.sql
-- المرحلة الثانية — حماية Supabase Storage.
-- المبدأ: كل الحاويات (buckets) خاصة (private). لا قراءة عامة لأي ملف.
--   * avatars        : صورة الملف الشخصي — يقرأها/يكتبها صاحبها فقط.
--   * academic-files : ملفات أكاديمية (المرحلة الرابعة) — الوصول وفق النطاق.
-- اصطلاح المسار:
--   avatars/<profile_id>/<filename>
--   academic-files/<university_id>/... (أول مجلد = معرّف الجامعة)
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

-- ============================ الحاويات ============================
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('avatars',        'avatars',        false, 2097152),   -- 2 MB
  ('academic-files', 'academic-files', false, 52428800)   -- 50 MB
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;

-- ============================ دالة مساعدة ============================
-- تستخرج معرّف الجامعة من أول مجلد في مسار الملف، أو null إن لم يكن UUID.
create or replace function public.storage_university_id(p_name text)
returns uuid
language sql
immutable
as $$
  select case
    when split_part(coalesce(p_name, ''), '/', 1)
         ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    then split_part(p_name, '/', 1)::uuid
    else null
  end;
$$;

comment on function public.storage_university_id(text) is
  'يستخرج معرّف الجامعة من أول مجلد في مسار ملف التخزين.';

-- ============================ سياسات avatars ============================
-- القراءة: صاحب الملف فقط.
drop policy if exists avatars_select_own on storage.objects;
create policy avatars_select_own on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- الإدراج: صاحب الملف فقط، وفي مجلده الخاص.
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- التحديث: صاحب الملف فقط.
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- الحذف: صاحب الملف فقط (صور الملف الشخصي قابلة للاستبدال).
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================ سياسات academic-files ============================
-- القراءة: من يملك وصولاً للجامعة المذكورة في أول مجلد من المسار.
-- (التدقيق الأدق على مستوى الكلية/التخصص مسؤولية المرحلة الرابعة عند تعريف الموارد.)
drop policy if exists academic_files_select_scoped on storage.objects;
create policy academic_files_select_scoped on storage.objects
  for select to authenticated
  using (
    bucket_id = 'academic-files'
    and public.storage_university_id(name) is not null
    and public.can_access_university(public.storage_university_id(name))
  );

-- الإدراج: يتطلب صلاحية إنشاء أكاديمي + وصولاً للجامعة.
drop policy if exists academic_files_insert_scoped on storage.objects;
create policy academic_files_insert_scoped on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'academic-files'
    and public.has_permission('academic.create')
    and public.storage_university_id(name) is not null
    and public.can_access_university(public.storage_university_id(name))
  );

-- التحديث: صلاحية تحديث أكاديمي + وصول للجامعة.
drop policy if exists academic_files_update_scoped on storage.objects;
create policy academic_files_update_scoped on storage.objects
  for update to authenticated
  using (
    bucket_id = 'academic-files'
    and public.has_permission('academic.update')
    and public.storage_university_id(name) is not null
    and public.can_access_university(public.storage_university_id(name))
  )
  with check (
    bucket_id = 'academic-files'
    and public.has_permission('academic.update')
    and public.storage_university_id(name) is not null
    and public.can_access_university(public.storage_university_id(name))
  );

-- لا سياسة DELETE على academic-files: الملفات الأكاديمية تُؤرشف ولا تُحذف نهائياً.


