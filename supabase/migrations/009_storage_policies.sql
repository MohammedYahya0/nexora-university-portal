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
