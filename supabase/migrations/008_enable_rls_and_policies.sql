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
