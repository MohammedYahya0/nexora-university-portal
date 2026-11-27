-- ============================================================
-- PART 19 -- FROM: 008_enable_rls_and_policies.sql (chunk 4)
-- ============================================================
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
