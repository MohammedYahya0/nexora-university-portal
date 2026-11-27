-- =============================================================================
-- 020_scope_container_fix.sql
-- المرحلة الرابعة — المرحلة الفرعية B: تصحيح فحص النطاق على حاويات الكتابة.
--
-- المشكلة المكتشفة أثناء الاختبار (10_announcements_targeting_test):
--   سياسات الحاوية (الإعلان الموجّه، حدث التقويم، رفع ملف التخزين) كانت تستخدم
--   can_access_scope(p_university := ...). وهذه الدالة تشترط عند طلب جامعة فقط أن
--   يكون بُعد الكلية في التكليف **فارغاً** (ra.college_id is null or ra.college_id = p_college
--   حيث p_college = null). فتفشل لكل تكليف على مستوى كلية/تخصص/دفعة، فيُمنع
--   مسؤول الكلية والمندوب من إنشاء إعلان موجّه أو حدث تقويم أو رفع ملف داخل نطاقهم —
--   خلافاً لقرار المالك (د2: الكتابة للمندوب ضمن نطاقه).
--
-- التصحيح (اتجاه واضح لكل حاوية):
--   * announcements الموجّه: الحاوية على مستوى الجامعة دائماً؛ يكفي أن يتقاطع
--     نطاق المنشئ الإداري/المندوب مع الجامعة (scope_intersects)، ويبقى التقييد
--     الدقيق على صفوف الاستهداف عبر announcement_target_in_scope (scope_covers).
--   * academic_calendar_events: الحدث يحمل أبعاد نطاقه؛ يُشترط أن يغطّي المنشئ
--     نطاق الحدث (scope_covers على أبعاد الحدث) للإنشاء والتحديث.
--   * storage/academic-files: المسار يشفّر الجامعة فقط؛ يُشترط الانتماء للجامعة
--     (is_in_university) مع صلاحية أكاديمية/مكتبة. التقييد الأدق على صف resources.
--
-- idempotent: drop policy / create policy فقط.
-- =============================================================================

-- ============================ 1) الإعلانات (الحاوية الموجّهة) ============================
drop policy if exists announcements_insert on public.announcements;
create policy announcements_insert on public.announcements
  for insert to authenticated
  with check (
    public.has_permission('announcements.manage')
    and (
      (audience_scope = 'university'
        and public.scope_covers(university_id, null, null, null, null, null, null))
      or (audience_scope = 'targeted'
        and public.scope_intersects(university_id, null, null, null, null, null, null))
    )
  );

drop policy if exists announcements_update on public.announcements;
create policy announcements_update on public.announcements
  for update to authenticated
  using (public.announcement_manageable(id))
  with check (
    public.has_permission('announcements.manage')
    and (
      (audience_scope = 'university'
        and public.scope_covers(university_id, null, null, null, null, null, null))
      or (audience_scope = 'targeted'
        and public.scope_intersects(university_id, null, null, null, null, null, null))
    )
  );

-- ============================ 2) أحداث التقويم ============================
drop policy if exists calendar_events_select on public.academic_calendar_events;
create policy calendar_events_select on public.academic_calendar_events
  for select to authenticated
  using (
    public.can_view_calendar_event(id)
    or (
      public.has_permission('calendar.manage')
      and public.scope_intersects(
            university_id, college_id, null, major_id, level_id, cohort_id, null)
    )
  );

drop policy if exists calendar_events_insert on public.academic_calendar_events;
create policy calendar_events_insert on public.academic_calendar_events
  for insert to authenticated
  with check (
    public.has_permission('calendar.manage')
    and public.scope_covers(
          university_id, college_id, null, major_id, level_id, cohort_id, null)
  );

drop policy if exists calendar_events_update on public.academic_calendar_events;
create policy calendar_events_update on public.academic_calendar_events
  for update to authenticated
  using (
    public.has_permission('calendar.manage')
    and public.scope_covers(
          university_id, college_id, null, major_id, level_id, cohort_id, null)
  )
  with check (
    public.has_permission('calendar.manage')
    and public.scope_covers(
          university_id, college_id, null, major_id, level_id, cohort_id, null)
  );

-- ============================ 3) التخزين (academic-files) ============================
drop policy if exists academic_files_insert_scoped on storage.objects;
create policy academic_files_insert_scoped on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.create') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.is_in_university(public.storage_university_id(name))
  );

drop policy if exists academic_files_update_scoped on storage.objects;
create policy academic_files_update_scoped on storage.objects
  for update to authenticated
  using (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.update') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.is_in_university(public.storage_university_id(name))
  )
  with check (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.update') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.is_in_university(public.storage_university_id(name))
  );
