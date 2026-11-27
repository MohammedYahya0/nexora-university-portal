-- ============================================================
-- PART 10 -- FROM: 005_student_enrollments.sql (chunk 1)
-- ============================================================
-- =============================================================================
-- 005_student_enrollments.sql
-- المرحلة الثانية — الانتساب الأكاديمي التاريخي.
-- يحافظ على تاريخ انتقالات الطالب: لا استبدال صامت، ولا حذف نهائي.
-- ملاحظة: لم يُشغَّل بعد. غير مُتحقَّق منه.
-- =============================================================================

create table if not exists public.student_enrollments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  major_id    uuid not null,
  level_id    uuid not null,
  cohort_id   uuid not null,
  section_id  uuid,
  start_date  date not null default current_date,
  end_date    date,
  status      text not null default 'active',
  reason      text,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  -- التخصص:
  constraint student_enrollments_major_fk
    foreign key (major_id) references public.majors (id) on delete restrict,
  -- ضمان أن المستوى يتبع التخصص، والدفعة تتبع المستوى، والشعبة تتبع الدفعة:
  constraint student_enrollments_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint student_enrollments_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint student_enrollments_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,

  constraint student_enrollments_dates_chk check (end_date is null or end_date >= start_date),
  constraint student_enrollments_status_chk
    check (status in ('active', 'ended', 'transferred', 'graduated', 'withdrawn')),
  constraint student_enrollments_reason_len check (reason is null or char_length(reason) <= 300),
  -- انتساب منتهٍ يجب أن يحمل تاريخ نهاية؛ وانتساب سارٍ لا يحمله.
  constraint student_enrollments_status_dates_chk check (
    (status = 'active' and end_date is null) or
    (status <> 'active' and end_date is not null)
  )
);
comment on table public.student_enrollments is
  'الانتساب الأكاديمي التاريخي. عند الترقية/النقل يُغلق السجل السابق ويُنشأ جديد.';

-- لا يملك الطالب أكثر من انتساب واحد سارٍ في الوقت نفسه.
create unique index if not exists student_enrollments_one_active
  on public.student_enrollments (student_id)
  where status = 'active';

create index if not exists student_enrollments_student_idx on public.student_enrollments (student_id);
create index if not exists student_enrollments_major_idx on public.student_enrollments (major_id);
create index if not exists student_enrollments_level_idx on public.student_enrollments (level_id);
create index if not exists student_enrollments_cohort_idx on public.student_enrollments (cohort_id);
create index if not exists student_enrollments_status_idx on public.student_enrollments (status);

drop trigger if exists trg_student_enrollments_updated_at on public.student_enrollments;
create trigger trg_student_enrollments_updated_at
  before update on public.student_enrollments
  for each row execute function public.set_updated_at();
