-- ============================================================
-- PART 5 -- FROM: 002_academic_structure.sql (chunk 4)
-- ============================================================
comment on table public.semesters is
  'الفصول الدراسية — تابعة لسنة أكاديمية. لا تداخل زمني داخل السنة نفسها.';
create index if not exists semesters_year_idx on public.semesters (academic_year_id);

-- منع تداخل الفصول زمنياً داخل السنة نفسها:
alter table public.semesters
  drop constraint if exists semesters_no_overlap;
alter table public.semesters
  add constraint semesters_no_overlap
  exclude using gist (
    academic_year_id with =,
    daterange(start_date, end_date, '[]') with &&
  );

drop trigger if exists trg_semesters_updated_at on public.semesters;
create trigger trg_semesters_updated_at
  before update on public.semesters
  for each row execute function public.set_updated_at();
