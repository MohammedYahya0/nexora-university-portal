-- =============================================================================
-- supabase/tests/13_schedules_lectures_management_test.sql
-- المرحلة الرابعة — المرحلة الفرعية D: سلامة بيانات الجداول والمحاضرات.
--
-- يغطّي القيود التي تعتمد عليها طبقة الإدارة (Server Actions) قبل RLS:
--   * CHECK للحصة: نطاق اليوم، ترتيب الوقت، طول القاعة، نوع الحصة، الحالة.
--   * CHECK للمحاضرة: ترتيب الوقت، طول الموضوع/الملاحظات، الحالة.
--   * حارس `022`: أن الحصة المرتبطة تتبع الطرح نفسه (23514) عند الإدراج والتعديل.
--   * الحذف: تسلسل الطرح (cascade) وتفريغ ربط المحاضرة عند حذف الحصة (set null).
--   * صلاحية دالة الحارس (SECURITY DEFINER ومحبوسة عن anon/authenticated).
--
-- تُنفَّذ الإدراجات الأولية بدور المالك (تتجاوز RLS) لأن الغرض سلامة القيود لا
-- العزل — والعزل مُغطّى في الاختبار 09.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 13
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- تجهيز البنية والطرحان (جامعة واحدة، طرحان لدفعتين مختلفتين)
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة اختبار أ', 'T-UA');
insert into public.colleges (id, university_id, name, code) values
  ('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'كلية أ1', 'T-CA1'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'كلية أ2', 'T-CA2');
insert into public.majors (id, college_id, name, code) values
  ('55555555-5555-5555-5555-555555555551', '33333333-3333-3333-3333-333333333331', 'تخصص أ1', 'T-MA1'),
  ('55555555-5555-5555-5555-555555555553', '33333333-3333-3333-3333-333333333333', 'تخصص أ2', 'T-MA2');
insert into public.levels (id, major_id, ordinal, name) values
  ('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', 1, 'مستوى أ1'),
  ('66666666-6666-6666-6666-666666666663', '55555555-5555-5555-5555-555555555553', 1, 'مستوى أ2');
insert into public.cohorts (id, level_id, name) values
  ('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 'دفعة أ1'),
  ('77777777-7777-7777-7777-777777777773', '66666666-6666-6666-6666-666666666663', 'دفعة أ2');
insert into public.academic_years (id, university_id, label, start_date, end_date, status) values
  ('10000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-2027', '2026-09-01', '2027-06-30', 'open');
insert into public.semesters (id, academic_year_id, label, start_date, end_date, status) values
  ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'الفصل الأول', '2026-09-01', '2027-01-15', 'open');
insert into public.courses (id, university_id, college_id, code, name_ar) values
  ('20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', 'T-A101', 'مقرر أ1'),
  ('20000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', 'T-A201', 'مقرر أ2');
insert into public.course_offerings
  (id, course_id, university_id, college_id, major_id, level_id, cohort_id, academic_year_id, semester_id)
  values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', '77777777-7777-7777-7777-777777777771', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555553', '66666666-6666-6666-6666-666666666663', '77777777-7777-7777-7777-777777777773', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002');

insert into public.schedules (id, offering_id, day_of_week, start_time, end_time, room) values
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 0, '08:00', '09:00', 'R1'),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 0, '08:00', '09:00', 'R2');

select ok(true, 'جُهّزت البنية والطرحان والحصتان');

-- ---------------------------------------------------------------------------
-- 1) قيود الحصة (schedules)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time)
     values ('30000000-0000-0000-0000-000000000001', 7, '10:00', '11:00') $$,
  '23514', NULL, 'منع يوم خارج النطاق ٠–٦');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time)
     values ('30000000-0000-0000-0000-000000000001', 1, '10:00', '10:00') $$,
  '23514', NULL, 'منع وقت نهاية لا يلي البداية (متساوٍ)');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time)
     values ('30000000-0000-0000-0000-000000000001', 1, '11:00', '10:00') $$,
  '23514', NULL, 'منع وقت نهاية قبل البداية');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time, room)
     values ('30000000-0000-0000-0000-000000000001', 1, '10:00', '11:00', '') $$,
  '23514', NULL, 'منع قاعة فارغة (schedules_room_len)');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time, room)
     values ('30000000-0000-0000-0000-000000000001', 1, '10:00', '11:00', repeat('X', 101)) $$,
  '23514', NULL, 'منع قاعة أطول من ١٠٠ حرف');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time, session_type)
     values ('30000000-0000-0000-0000-000000000001', 1, '10:00', '11:00', 'weird') $$,
  '23514', NULL, 'منع نوع حصة غير معروف (schedules_session_type_chk)');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time, status)
     values ('30000000-0000-0000-0000-000000000001', 1, '10:00', '11:00', 'weird') $$,
  '23514', NULL, 'منع حالة حصة غير معروفة (schedules_status_chk)');
select throws_ok(
  $$ insert into public.schedules (offering_id, day_of_week, start_time, end_time)
     values ('99999999-9999-9999-9999-999999999999', 1, '10:00', '11:00') $$,
  '23503', NULL, 'منع حصة لطرح غير موجود (schedules_offering_fk)');

-- ---------------------------------------------------------------------------
-- 2) قيود المحاضرة (lectures)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.lectures (offering_id, lecture_date, start_time, end_time)
     values ('30000000-0000-0000-0000-000000000001', '2026-10-01', '10:00', '09:00') $$,
  '23514', NULL, 'منع وقت نهاية قبل البداية في المحاضرة');
select throws_ok(
  $$ insert into public.lectures (offering_id, lecture_date, topic)
     values ('30000000-0000-0000-0000-000000000001', '2026-10-01', repeat('X', 201)) $$,
  '23514', NULL, 'منع موضوع أطول من ٢٠٠ حرف (lectures_topic_len)');
select throws_ok(
  $$ insert into public.lectures (offering_id, lecture_date, notes)
     values ('30000000-0000-0000-0000-000000000001', '2026-10-01', repeat('X', 2001)) $$,
  '23514', NULL, 'منع ملاحظات أطول من ٢٠٠٠ حرف (lectures_notes_len)');
select throws_ok(
  $$ insert into public.lectures (offering_id, lecture_date, status)
     values ('30000000-0000-0000-0000-000000000001', '2026-10-01', 'weird') $$,
  '23514', NULL, 'منع حالة محاضرة غير معروفة (lectures_status_chk)');

-- ---------------------------------------------------------------------------
-- 3) حارس 022: الحصة المرتبطة تتبع الطرح نفسه
-- ---------------------------------------------------------------------------
insert into public.lectures (id, offering_id, schedule_id, lecture_date)
  values ('50000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001',
          '40000000-0000-0000-0000-000000000001', '2026-10-01');
select is((select count(*) from public.lectures where id = '50000000-0000-0000-0000-000000000001'),
  1::bigint, 'محاضرة مرتبطة بحصة من الطرح نفسه مقبولة');

select throws_ok(
  $$ insert into public.lectures (offering_id, schedule_id, lecture_date)
     values ('30000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', '2026-10-01') $$,
  '23514', NULL, 'منع محاضرة بحصة من طرح آخر (حارس 022 عند الإدراج)');
select throws_ok(
  $$ update public.lectures set schedule_id = '40000000-0000-0000-0000-000000000002'
     where id = '50000000-0000-0000-0000-000000000001' $$,
  '23514', NULL, 'منع تعديل محاضرة لتشير إلى حصة من طرح آخر (حارس 022 عند التعديل)');

insert into public.lectures (id, offering_id, schedule_id, lecture_date)
  values ('50000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002',
          '40000000-0000-0000-0000-000000000002', '2026-10-01');
select is((select count(*) from public.lectures where id = '50000000-0000-0000-0000-000000000002'),
  1::bigint, 'محاضرة الطرح الثاني مرتبطة بحصته مقبولة');
insert into public.lectures (id, offering_id, lecture_date)
  values ('50000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', '2026-10-02');
select is((select count(*) from public.lectures where id = '50000000-0000-0000-0000-000000000003'),
  1::bigint, 'محاضرة مستقلة بلا حصة مقبولة');

-- ---------------------------------------------------------------------------
-- 4) الحذف: set null عند حذف الحصة، وcascade عند حذف الطرح
-- ---------------------------------------------------------------------------
delete from public.schedules where id = '40000000-0000-0000-0000-000000000002';
select ok(
  (select schedule_id from public.lectures where id = '50000000-0000-0000-0000-000000000002') is null,
  'حذف الحصة يفرّغ ربط المحاضرة (on delete set null)');
select is((select count(*) from public.lectures where id = '50000000-0000-0000-0000-000000000002'),
  1::bigint, 'المحاضرة تبقى بعد حذف الحصة');

delete from public.course_offerings where id = '30000000-0000-0000-0000-000000000002';
select is((select count(*) from public.schedules where offering_id = '30000000-0000-0000-0000-000000000002'),
  0::bigint, 'حُذفت حصص الطرح تسلسلياً (on delete cascade)');
select is((select count(*) from public.lectures where offering_id = '30000000-0000-0000-0000-000000000002'),
  0::bigint, 'حُذفت محاضرات الطرح تسلسلياً (on delete cascade)');

-- ---------------------------------------------------------------------------
-- 5) صلاحية دالة الحارس
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('authenticated', 'public.lectures_schedule_offering_guard()', 'execute'),
  'دالة الحارس غير قابلة للتنفيذ المباشر من authenticated');
select ok(
  not has_function_privilege('anon', 'public.lectures_schedule_offering_guard()', 'execute'),
  'دالة الحارس غير قابلة للتنفيذ من anon');
select ok(
  (select prosecdef from pg_proc where proname = 'lectures_schedule_offering_guard'),
  'دالة الحارس SECURITY DEFINER');

reset role;
select * from finish();
rollback;
