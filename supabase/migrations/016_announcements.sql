-- =============================================================================
-- 016_announcements.sql
-- المرحلة الرابعة — المرحلة الفرعية B: الإعلانات والاستهداف.
--
--   announcements        الإعلان (مسودة/منشور/مؤرشف، أولوية، نافذة ظهور).
--   announcement_targets  الجمهور المستهدف (صفوف متعددة، كل بُعد اختياري).
--
-- المبدأ:
-- - الظهور (select) مشروط بالحالة + النافذة + الجمهور/الاستهداف (دوال SECURITY DEFINER).
-- - النشر (الانتقال إلى published) يتطلب صلاحية announcements.publish (trigger).
-- - لا يُنشئ مستخدم إعلاناً أوسع من نطاقه: الإعلان الجامعي يتطلب تغطية الجامعة،
--   والإعلان الموجّه يتطلب أن يكون كل صف استهداف داخل نطاق المنشئ.
--
-- idempotent.
-- =============================================================================

-- ============================ 1) الإعلانات ============================
create table if not exists public.announcements (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null,
  title          text not null,
  body           text not null,
  status         text not null default 'draft',
  priority       text not null default 'normal',
  audience_scope text not null default 'university',
  published_at   timestamptz,
  starts_at      timestamptz,
  ends_at        timestamptz,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint announcements_id_university_key unique (id, university_id),
  constraint announcements_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,

  constraint announcements_title_len check (char_length(title) between 2 and 200),
  constraint announcements_body_len check (char_length(body) between 1 and 10000),
  constraint announcements_status_chk check (status in ('draft', 'published', 'archived')),
  constraint announcements_priority_chk check (priority in ('low', 'normal', 'high', 'urgent')),
  constraint announcements_audience_chk check (audience_scope in ('university', 'targeted')),
  constraint announcements_window_chk check (ends_at is null or starts_at is null or ends_at >= starts_at),
  constraint announcements_published_chk check (status <> 'published' or published_at is not null)
);
comment on table public.announcements is
  'الإعلانات — جامعة + جمهور (عام/موجّه). لا حذف نهائي (أرشفة).';
create index if not exists announcements_university_status_idx
  on public.announcements (university_id, status, published_at desc);
create index if not exists announcements_audience_idx on public.announcements (audience_scope);

drop trigger if exists trg_announcements_updated_at on public.announcements;
create trigger trg_announcements_updated_at
  before update on public.announcements
  for each row execute function public.set_updated_at();

-- ============================ 2) الاستهداف ============================
create table if not exists public.announcement_targets (
  id              uuid primary key default gen_random_uuid(),
  announcement_id uuid not null,
  university_id   uuid not null,
  college_id      uuid,
  department_id   uuid,
  major_id        uuid,
  level_id        uuid,
  cohort_id       uuid,
  section_id      uuid,
  created_at      timestamptz not null default now(),

  constraint announcement_targets_announcement_fk
    foreign key (announcement_id, university_id)
    references public.announcements (id, university_id) on delete cascade,
  constraint announcement_targets_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint announcement_targets_department_scope_fk
    foreign key (department_id, college_id) references public.departments (id, college_id) on delete restrict,
  constraint announcement_targets_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint announcement_targets_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint announcement_targets_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint announcement_targets_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint announcement_targets_scope_chain_chk check (
    (department_id is null or college_id is not null) and
    (major_id      is null or college_id is not null) and
    (level_id      is null or major_id   is not null) and
    (cohort_id     is null or level_id   is not null) and
    (section_id    is null or cohort_id  is not null)
  )
);
comment on table public.announcement_targets is
  'استهداف الإعلان — صف لكل جمهور. تُحذف تسلسلياً مع الإعلان.';
create unique index if not exists announcement_targets_unique_dims
  on public.announcement_targets (
    announcement_id,
    coalesce(college_id,    '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(major_id,      '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(level_id,      '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(cohort_id,     '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(section_id,    '00000000-0000-0000-0000-000000000000'::uuid)
  );
create index if not exists announcement_targets_announcement_idx
  on public.announcement_targets (announcement_id);
create index if not exists announcement_targets_major_level_idx
  on public.announcement_targets (major_id, level_id);

-- ============================ 3) حارس النشر ============================
create or replace function public.announcements_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_newly_published boolean;
begin
  if new.status = 'published' then
    v_newly_published := (tg_op = 'INSERT');
    if not v_newly_published then
      v_newly_published := (old.status is distinct from 'published');
    end if;
    if v_newly_published then
      if not public.has_permission('announcements.publish') then
        raise exception 'غير مصرّح بنشر الإعلان.' using errcode = '42501';
      end if;
      new.published_at := coalesce(new.published_at, now());
    end if;
  end if;
  return new;
end;
$$;
comment on function public.announcements_guard() is
  'حارس النشر: يتطلب announcements.publish ويضبط published_at.';

drop trigger if exists trg_announcements_guard on public.announcements;
create trigger trg_announcements_guard
  before insert or update on public.announcements
  for each row execute function public.announcements_guard();

revoke all on function public.announcements_guard() from public, anon, authenticated;

-- ============================ 4) دوال الظهور/الإدارة ============================
create or replace function public.can_view_announcement(p_announcement uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.announcements a
    where a.id = p_announcement
      and a.status = 'published'
      and (a.starts_at is null or a.starts_at <= now())
      and (a.ends_at   is null or a.ends_at   >= now())
      and (
        (a.audience_scope = 'university' and public.is_in_university(a.university_id))
        or (
          a.audience_scope = 'targeted'
          and exists (
            select 1
            from public.announcement_targets t
            where t.announcement_id = a.id
              and (
                public.student_matches_scope(
                  t.university_id, t.college_id, t.department_id,
                  t.major_id, t.level_id, t.cohort_id, t.section_id)
                or public.scope_intersects(
                  t.university_id, t.college_id, t.department_id,
                  t.major_id, t.level_id, t.cohort_id, t.section_id)
              )
          )
        )
      )
  );
$$;
comment on function public.can_view_announcement(uuid) is
  'هل يظهر الإعلان للمستخدم؟ (منشور + نافذة + جمهور عام أو استهداف مطابق).';

create or replace function public.announcement_manageable(p_announcement uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('announcements.manage') and exists (
    select 1
    from public.announcements a
    where a.id = p_announcement
      and (
        a.created_by = auth.uid()
        or public.scope_covers(a.university_id, null, null, null, null, null, null)
        or exists (
          select 1
          from public.announcement_targets t
          where t.announcement_id = a.id
            and public.scope_intersects(
              t.university_id, t.college_id, t.department_id,
              t.major_id, t.level_id, t.cohort_id, t.section_id)
        )
      )
  );
$$;
comment on function public.announcement_manageable(uuid) is
  'هل يُدار الإعلان (مسودة/منشور) من المستخدم؟ (صلاحية + إنشاءه أو نطاقه أو نطاق استهدافه).';

create or replace function public.announcement_target_in_scope(
  p_announcement uuid,
  p_university   uuid,
  p_college      uuid,
  p_department   uuid,
  p_major        uuid,
  p_level        uuid,
  p_cohort       uuid,
  p_section      uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('announcements.manage') and exists (
    select 1
    from public.announcements a
    where a.id = p_announcement
      and a.audience_scope = 'targeted'
      and a.university_id = p_university
      and public.scope_covers(
            p_university, p_college, p_department, p_major, p_level, p_cohort, p_section)
  );
$$;
comment on function public.announcement_target_in_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'هل يجوز للمستخدم كتابة صف استهداف بهذا النطاق على هذا الإعلان؟';

revoke all on function public.can_view_announcement(uuid) from public, anon, authenticated;
revoke all on function public.announcement_manageable(uuid) from public, anon, authenticated;
revoke all on function public.announcement_target_in_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.can_view_announcement(uuid) to authenticated;
grant execute on function public.announcement_manageable(uuid) to authenticated;
grant execute on function public.announcement_target_in_scope(uuid, uuid, uuid, uuid, uuid, uuid, uuid, uuid)
  to authenticated;

-- ============================ 5) RLS ============================
alter table public.announcements         enable row level security;
alter table public.announcement_targets  enable row level security;

drop policy if exists announcements_select on public.announcements;
create policy announcements_select on public.announcements
  for select to authenticated
  using (public.can_view_announcement(id) or public.announcement_manageable(id));

drop policy if exists announcements_insert on public.announcements;
create policy announcements_insert on public.announcements
  for insert to authenticated
  with check (
    public.has_permission('announcements.manage')
    and (
      (audience_scope = 'university'
        and public.scope_covers(university_id, null, null, null, null, null, null))
      or (audience_scope = 'targeted'
        and public.can_access_scope(p_university := university_id))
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
        and public.can_access_scope(p_university := university_id))
    )
  );

drop policy if exists announcement_targets_select on public.announcement_targets;
create policy announcement_targets_select on public.announcement_targets
  for select to authenticated
  using (public.can_view_announcement(announcement_id) or public.announcement_manageable(announcement_id));

drop policy if exists announcement_targets_insert on public.announcement_targets;
create policy announcement_targets_insert on public.announcement_targets
  for insert to authenticated
  with check (
    public.announcement_target_in_scope(
      announcement_id, university_id, college_id, department_id, major_id, level_id, cohort_id, section_id)
  );

drop policy if exists announcement_targets_update on public.announcement_targets;
create policy announcement_targets_update on public.announcement_targets
  for update to authenticated
  using (public.announcement_manageable(announcement_id))
  with check (
    public.announcement_target_in_scope(
      announcement_id, university_id, college_id, department_id, major_id, level_id, cohort_id, section_id)
  );

drop policy if exists announcement_targets_delete on public.announcement_targets;
create policy announcement_targets_delete on public.announcement_targets
  for delete to authenticated
  using (public.announcement_manageable(announcement_id));

-- ============================ 6) منح الجداول ============================
revoke all on public.announcements        from anon, public;
revoke all on public.announcement_targets from anon, public;
grant select, insert, update on public.announcements to authenticated;
grant select, insert, update, delete on public.announcement_targets to authenticated;
