-- ============================================================
-- PART 16 -- FROM: 008_enable_rls_and_policies.sql (chunk 1)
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
