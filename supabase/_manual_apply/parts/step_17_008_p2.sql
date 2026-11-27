-- ============================================================
-- PART 17 -- FROM: 008_enable_rls_and_policies.sql (chunk 2)
-- ============================================================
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
