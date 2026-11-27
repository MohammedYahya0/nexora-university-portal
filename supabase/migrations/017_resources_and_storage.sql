-- =============================================================================
-- 017_resources_and_storage.sql
-- المرحلة الرابعة — المرحلة الفرعية B: المكتبة الإلكترونية + سياسات التخزين.
--
--   resources  بيانات الملف (metadata)؛ الملف نفسه في حاوية academic-files.
--
-- المبدأ:
-- - حاوية academic-files تبقى خاصة. لا روابط عامة؛ التنزيل عبر signed URL
--   قصير العمر يُولَّد على الخادم بعد فحص صلاحية صف المورد.
-- - trigger يشتقّ النطاق من الطرح/المقرر عند وجودهما لضمان الاتساق ومنع التزوير.
-- - القراءة وفق النطاق (إداري) أو انتساب الطالب.
--
-- idempotent.
-- =============================================================================

-- ============================ 1) الجدول ============================
create table if not exists public.resources (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null,
  college_id     uuid,
  course_id      uuid,
  offering_id    uuid,
  major_id       uuid,
  level_id       uuid,
  cohort_id      uuid,
  section_id     uuid,
  title          text not null,
  description    text,
  resource_type  text not null default 'other',
  storage_path   text not null,
  file_name      text,
  mime_type      text,
  file_size      bigint,
  status         text not null default 'active',
  uploaded_by    uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint resources_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint resources_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint resources_course_scope_fk
    foreign key (course_id, university_id) references public.courses (id, university_id) on delete restrict,
  constraint resources_offering_scope_fk
    foreign key (offering_id, university_id) references public.course_offerings (id, university_id) on delete restrict,
  constraint resources_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint resources_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint resources_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint resources_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint resources_title_len check (char_length(title) between 2 and 200),
  constraint resources_description_len check (description is null or char_length(description) <= 2000),
  constraint resources_type_chk
    check (resource_type in ('lecture', 'summary', 'reference', 'book', 'assignment', 'sample', 'other')),
  constraint resources_storage_path_len check (char_length(storage_path) between 3 and 500),
  constraint resources_file_size_chk check (file_size is null or file_size > 0),
  constraint resources_status_chk check (status in ('active', 'archived')),
  constraint resources_scope_chain_chk check (
    (major_id   is null or college_id is not null) and
    (level_id   is null or major_id   is not null) and
    (cohort_id  is null or level_id   is not null) and
    (section_id is null or cohort_id  is not null)
  )
);
comment on table public.resources is
  'مواد المكتبة — بيانات الملف (المسار في حاوية academic-files الخاصة). لا حذف نهائي (أرشفة).';
create index if not exists resources_university_idx on public.resources (university_id);
create index if not exists resources_college_idx on public.resources (college_id);
create index if not exists resources_course_idx on public.resources (course_id);
create index if not exists resources_offering_idx on public.resources (offering_id);
create index if not exists resources_major_level_idx on public.resources (major_id, level_id);
create index if not exists resources_type_idx on public.resources (resource_type);
create index if not exists resources_status_idx on public.resources (status);

drop trigger if exists trg_resources_updated_at on public.resources;
create trigger trg_resources_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

-- ============================ 2) حارس النطاق ============================
-- يشتقّ النطاق من الطرح (الأدق) ثم من المقرر، لمنع تزوير university_id/college_id.
create or replace function public.resources_scope_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offering public.course_offerings%rowtype;
  v_course   public.courses%rowtype;
begin
  if new.offering_id is not null then
    select * into v_offering from public.course_offerings where id = new.offering_id;
    if found then
      new.university_id := v_offering.university_id;
      new.college_id    := v_offering.college_id;
      new.course_id     := coalesce(new.course_id, v_offering.course_id);
      new.major_id      := v_offering.major_id;
      new.level_id      := v_offering.level_id;
      new.cohort_id     := v_offering.cohort_id;
      new.section_id    := v_offering.section_id;
    end if;
  elsif new.course_id is not null then
    select * into v_course from public.courses where id = new.course_id;
    if found then
      new.university_id := v_course.university_id;
      new.college_id    := coalesce(new.college_id, v_course.college_id);
    end if;
  end if;
  return new;
end;
$$;
comment on function public.resources_scope_guard() is
  'يشتقّ نطاق المورد من الطرح/المقرر عند وجودهما لمنع تزوير النطاق.';

drop trigger if exists trg_resources_scope_guard on public.resources;
create trigger trg_resources_scope_guard
  before insert or update on public.resources
  for each row execute function public.resources_scope_guard();

revoke all on function public.resources_scope_guard() from public, anon, authenticated;

-- ============================ 3) دوال النطاق ============================
create or replace function public.resource_in_scope(p_resource uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.resources r
    where r.id = p_resource
      and (
        (r.offering_id is not null and public.offering_in_scope(r.offering_id))
        or public.scope_intersects(
              r.university_id, r.college_id, null, r.major_id, r.level_id, r.cohort_id, r.section_id)
      )
  );
$$;
comment on function public.resource_in_scope(uuid) is
  'هل يقع المورد ضمن نطاق المستخدم (إداري/مندوب)؟';

create or replace function public.resource_matches_student(p_resource uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.resources r
    where r.id = p_resource
      and (
        (r.offering_id is not null and public.offering_matches_student(r.offering_id))
        or public.student_matches_scope(
              r.university_id, r.college_id, null, r.major_id, r.level_id, r.cohort_id, r.section_id)
      )
  );
$$;
comment on function public.resource_matches_student(uuid) is
  'هل يطابق المورد انتساب الطالب الحالي الساري؟';

revoke all on function public.resource_in_scope(uuid) from public, anon, authenticated;
revoke all on function public.resource_matches_student(uuid) from public, anon, authenticated;
grant execute on function public.resource_in_scope(uuid) to authenticated;
grant execute on function public.resource_matches_student(uuid) to authenticated;

-- ============================ 4) RLS ============================
alter table public.resources enable row level security;

drop policy if exists resources_select on public.resources;
create policy resources_select on public.resources
  for select to authenticated
  using (public.resource_in_scope(id) or public.resource_matches_student(id));

drop policy if exists resources_insert on public.resources;
create policy resources_insert on public.resources
  for insert to authenticated
  with check (
    public.has_permission('library.manage')
    and public.scope_covers(university_id, college_id, null, major_id, level_id, cohort_id, section_id)
  );

drop policy if exists resources_update on public.resources;
create policy resources_update on public.resources
  for update to authenticated
  using (public.resource_in_scope(id))
  with check (
    public.has_permission('library.manage')
    and public.scope_covers(university_id, college_id, null, major_id, level_id, cohort_id, section_id)
  );

-- ============================ 5) منح الجدول ============================
revoke all on public.resources from anon, public;
grant select, insert, update on public.resources to authenticated;

-- ============================ 6) سياسات التخزين (academic-files) ============================
-- القراءة: من ينتمي للجامعة المذكورة في أول مجلد (يشمل الطلاب). التنزيل الفعلي
-- يبقى عبر signed URL بعد فحص صف المورد في طبقة الخادم.
drop policy if exists academic_files_select_scoped on storage.objects;
create policy academic_files_select_scoped on storage.objects
  for select to authenticated
  using (
    bucket_id = 'academic-files'
    and public.storage_university_id(name) is not null
    and public.is_in_university(public.storage_university_id(name))
  );

-- الإدراج: صلاحية أكاديمية أو مكتبة + وصول للجامعة.
drop policy if exists academic_files_insert_scoped on storage.objects;
create policy academic_files_insert_scoped on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.create') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.can_access_scope(p_university := public.storage_university_id(name))
  );

drop policy if exists academic_files_update_scoped on storage.objects;
create policy academic_files_update_scoped on storage.objects
  for update to authenticated
  using (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.update') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.can_access_scope(p_university := public.storage_university_id(name))
  )
  with check (
    bucket_id = 'academic-files'
    and (public.has_permission('academic.update') or public.has_permission('library.manage'))
    and public.storage_university_id(name) is not null
    and public.can_access_scope(p_university := public.storage_university_id(name))
  );
