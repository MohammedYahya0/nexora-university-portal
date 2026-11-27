-- ============================================================
-- PART 21 -- FROM: 009_storage_policies.sql (chunk 2)
-- ============================================================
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
