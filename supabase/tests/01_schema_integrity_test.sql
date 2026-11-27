-- =============================================================================
-- supabase/tests/01_schema_integrity_test.sql
-- اختبارات العلاقات والقيود: الجداول، المفاتيح، UNIQUE، CHECK، FK المركّبة،
-- ومنع التداخل الزمني.
--
-- التشغيل: supabase test db   (يتطلب Supabase CLI + Docker)
-- ⚠️ لم يُشغَّل بعد — غير مُتحقَّق منه. لا تُعتبر أي نتيجة ناجحة حتى التنفيذ الفعلي.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- 1) وجود الجداول
-- ---------------------------------------------------------------------------
select has_table('public', 'universities',         'جدول universities موجود');
select has_table('public', 'colleges',             'جدول colleges موجود');
select has_table('public', 'departments',          'جدول departments موجود');
select has_table('public', 'majors',               'جدول majors موجود');
select has_table('public', 'levels',               'جدول levels موجود');
select has_table('public', 'cohorts',              'جدول cohorts موجود');
select has_table('public', 'sections',             'جدول sections موجود');
select has_table('public', 'academic_years',       'جدول academic_years موجود');
select has_table('public', 'semesters',            'جدول semesters موجود');
select has_table('public', 'profiles',             'جدول profiles موجود');
select has_table('public', 'students',             'جدول students موجود');
select has_table('public', 'roles',                'جدول roles موجود');
select has_table('public', 'permissions',          'جدول permissions موجود');
select has_table('public', 'role_permissions',     'جدول role_permissions موجود');
select has_table('public', 'role_assignments',     'جدول role_assignments موجود');
select has_table('public', 'delegate_assignments', 'جدول delegate_assignments موجود');
select has_table('public', 'student_enrollments',  'جدول student_enrollments موجود');
select has_table('public', 'audit_logs',           'جدول audit_logs موجود');

-- ---------------------------------------------------------------------------
-- 2) المفاتيح الأساسية
-- ---------------------------------------------------------------------------
select col_is_pk('public', 'universities', 'id', 'universities.id مفتاح أساسي');
select col_is_pk('public', 'colleges',     'id', 'colleges.id مفتاح أساسي');
select col_is_pk('public', 'profiles',     'id', 'profiles.id مفتاح أساسي');
select col_is_pk('public', 'students',     'id', 'students.id مفتاح أساسي');
select col_is_pk('public', 'audit_logs',   'id', 'audit_logs.id مفتاح أساسي');

-- ---------------------------------------------------------------------------
-- 3) قيود UNIQUE المركّبة اللازمة لسلامة النطاق
-- ---------------------------------------------------------------------------
select ok(
  exists (select 1 from pg_constraint where conname = 'colleges_id_university_key'),
  'قيد UNIQUE (id, university_id) على colleges موجود');
select ok(
  exists (select 1 from pg_constraint where conname = 'departments_id_college_key'),
  'قيد UNIQUE (id, college_id) على departments موجود');
select ok(
  exists (select 1 from pg_constraint where conname = 'majors_id_college_key'),
  'قيد UNIQUE (id, college_id) على majors موجود');
select ok(
  exists (select 1 from pg_constraint where conname = 'levels_id_major_key'),
  'قيد UNIQUE (id, major_id) على levels موجود');
select ok(
  exists (select 1 from pg_constraint where conname = 'cohorts_id_level_key'),
  'قيد UNIQUE (id, level_id) على cohorts موجود');
select ok(
  exists (select 1 from pg_constraint where conname = 'sections_id_cohort_key'),
  'قيد UNIQUE (id, cohort_id) على sections موجود');

-- ---------------------------------------------------------------------------
-- 4) المفتاح الأجنبي المركّب: القسم والتخصص من الكلية نفسها
-- ---------------------------------------------------------------------------
select ok(
  exists (select 1 from pg_constraint where conname = 'majors_department_same_college_fk'),
  'قيد FK مركّب (department_id, college_id) موجود');

-- ---------------------------------------------------------------------------
-- 5) تجهيز بيانات للاختبارات السلوكية
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة اختبار أ', 'T-UA'),
  ('22222222-2222-2222-2222-222222222222', 'جامعة اختبار ب', 'T-UB');

insert into public.colleges (id, university_id, name, code) values
  ('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'كلية أ', 'T-CA'),
  ('33333333-3333-3333-3333-333333333332', '22222222-2222-2222-2222-222222222222', 'كلية ب', 'T-CB');

insert into public.departments (id, college_id, name, code) values
  ('44444444-4444-4444-4444-444444444441', '33333333-3333-3333-3333-333333333331', 'قسم أ', 'T-DA');

insert into public.majors (id, college_id, department_id, name, code) values
  ('55555555-5555-5555-5555-555555555551', '33333333-3333-3333-3333-333333333331',
   '44444444-4444-4444-4444-444444444441', 'تخصص أ', 'T-MA');

insert into public.levels (id, major_id, ordinal, name) values
  ('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', 1, 'المستوى الأول');

insert into public.cohorts (id, level_id, name) values
  ('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 'دفعة أ');

insert into public.sections (id, cohort_id, code) values
  ('88888888-8888-8888-8888-888888888881', '77777777-7777-7777-7777-777777777771', 'A');

select ok(true, 'أُدرجت بيانات الهيكل الأكاديمي بنجاح');

-- ---------------------------------------------------------------------------
-- 6) رفض FK غير موجود
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.colleges (university_id, name, code)
     values ('99999999-9999-9999-9999-999999999999', 'كلية يتيمة', 'T-ORPHAN') $$,
  '23503', NULL, 'FK: رفض كلية بجامعة غير موجودة');

-- ---------------------------------------------------------------------------
-- 7) رفض ربط قسم بكلية أخرى (مفتاح مركّب)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.majors (college_id, department_id, name, code)
     values ('33333333-3333-3333-3333-333333333332',
             '44444444-4444-4444-4444-444444444441', 'تخصص مختلط', 'T-MIX') $$,
  '23503', NULL, 'FK مركّب: رفض تخصصاً بقسم من كلية أخرى');

-- ---------------------------------------------------------------------------
-- 8) رفض التكرار الذي تمنعه UNIQUE
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.universities (name, code) values ('جامعة اختبار أ', 'T-UA2') $$,
  '23505', NULL, 'UNIQUE: رفض اسم جامعة مكرر');

select throws_ok(
  $$ insert into public.levels (major_id, ordinal, name)
     values ('55555555-5555-5555-5555-555555555551', 1, 'مستوى مكرر') $$,
  '23505', NULL, 'UNIQUE: رفض ترتيب مستوى مكرر داخل التخصص');

-- ---------------------------------------------------------------------------
-- 9) رفض القيم المخالفة لقيود CHECK
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.universities (name, code, status)
     values ('جامعة حالة خاطئة', 'T-BAD', 'not_a_status') $$,
  '23514', NULL, 'CHECK: رفض حالة جامعة غير معروفة');

select throws_ok(
  $$ insert into public.levels (major_id, ordinal, name)
     values ('55555555-5555-5555-5555-555555555551', 0, 'مستوى صفري') $$,
  '23514', NULL, 'CHECK: رفض ترتيب مستوى = 0');

select throws_ok(
  $$ insert into public.academic_years (university_id, label, start_date, end_date)
     values ('11111111-1111-1111-1111-111111111111', 'سنة معكوسة',
             '2027-09-01', '2027-06-01') $$,
  '23514', NULL, 'CHECK: رفض نطاقاً زمنياً معكوساً');

-- ---------------------------------------------------------------------------
-- 10) منع التداخل الزمني للسنوات داخل الجامعة (EXCLUDE)
-- ---------------------------------------------------------------------------
insert into public.academic_years (university_id, label, start_date, end_date)
values ('11111111-1111-1111-1111-111111111111', 'سنة 2027', '2027-01-01', '2027-12-31');

select throws_ok(
  $$ insert into public.academic_years (university_id, label, start_date, end_date)
     values ('11111111-1111-1111-1111-111111111111', 'سنة متداخلة',
             '2027-06-01', '2028-05-31') $$,
  '23P01', NULL, 'EXCLUDE: رفض سنة أكاديمية متداخلة زمنياً في الجامعة نفسها');

select ok(
  (select count(*) from public.academic_years
   where university_id = '11111111-1111-1111-1111-111111111111') = 1,
  'لم تُضف السنة المتداخلة');

select * from finish();
rollback;
