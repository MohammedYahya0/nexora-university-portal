-- ============================================================
-- PART 2 -- FROM: 002_academic_structure.sql (chunk 1)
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
