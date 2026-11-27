-- ============================================================
-- PART 18 -- FROM: 008_enable_rls_and_policies.sql (chunk 3)
-- ============================================================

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
