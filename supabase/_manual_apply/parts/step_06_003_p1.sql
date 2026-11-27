-- ============================================================
-- PART 6 -- FROM: 003_auth_profiles.sql (chunk 1)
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
