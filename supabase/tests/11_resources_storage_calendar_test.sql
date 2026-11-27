-- =============================================================================
-- supabase/tests/11_resources_storage_calendar_test.sql
-- المرحلة الرابعة — المرحلة الفرعية B: المكتبة + التخزين + التقويم الأكاديمي.
--
-- يغطّي:
--   * resources: عزل القراءة (طالب بانتسابه، إداري/مندوب بنطاقه)، منع كتابة الطالب،
--     حارس النطاق (يشتقّ من الطرح/المقرر) وقيد مسار التخزين (23514).
--   * storage/academic-files: قراءة/كتابة وفق الانتماء للجامعة، ومنع anon.
--   * academic_calendar_events: الظهور للمنشور ضمن النطاق، إدارة ونشر بالصلاحية والنطاق،
--     قيد سلسلة النطاق (23514).
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 11
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز: الهيكل الأكاديمي والطرح
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة اختبار أ', 'T-UA'),
  ('22222222-2222-2222-2222-222222222222', 'جامعة اختبار ب', 'T-UB');
insert into public.colleges (id, university_id, name, code) values
  ('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'كلية أ1', 'T-CA1'),
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'كلية أ2', 'T-CA2'),
  ('33333333-3333-3333-3333-333333333332', '22222222-2222-2222-2222-222222222222', 'كلية ب1', 'T-CB1');
insert into public.majors (id, college_id, name, code) values
  ('55555555-5555-5555-5555-555555555551', '33333333-3333-3333-3333-333333333331', 'تخصص أ1', 'T-MA1'),
  ('55555555-5555-5555-5555-555555555553', '33333333-3333-3333-3333-333333333333', 'تخصص أ2', 'T-MA2'),
  ('55555555-5555-5555-5555-555555555552', '33333333-3333-3333-3333-333333333332', 'تخصص ب1', 'T-MB1');
insert into public.levels (id, major_id, ordinal, name) values
  ('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', 1, 'مستوى أ1'),
  ('66666666-6666-6666-6666-666666666663', '55555555-5555-5555-5555-555555555553', 1, 'مستوى أ2'),
  ('66666666-6666-6666-6666-666666666662', '55555555-5555-5555-5555-555555555552', 1, 'مستوى ب1');
insert into public.cohorts (id, level_id, name) values
  ('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 'دفعة أ1'),
  ('77777777-7777-7777-7777-777777777773', '66666666-6666-6666-6666-666666666663', 'دفعة أ2'),
  ('77777777-7777-7777-7777-777777777772', '66666666-6666-6666-6666-666666666662', 'دفعة ب1');
insert into public.academic_years (id, university_id, label, start_date, end_date, status) values
  ('10000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '2026-2027', '2026-09-01', '2027-06-30', 'open'),
  ('10000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', '2026-2027', '2026-09-01', '2027-06-30', 'open');
insert into public.semesters (id, academic_year_id, label, start_date, end_date, status) values
  ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'الفصل الأول', '2026-09-01', '2027-01-15', 'open'),
  ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003', 'الفصل الأول', '2026-09-01', '2027-01-15', 'open');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.sys@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير النظام"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.uni@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير جامعة أ"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.col@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مسؤول كلية أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.del@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مندوب كلية أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.stu.a1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.stu.a2@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ2"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p11.stu.b1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب ب1"}',now(),now());

insert into public.students (id, student_number) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'T-3006'),
  ('aaaaaaaa-0000-0000-0000-000000000008', 'T-3008'),
  ('aaaaaaaa-0000-0000-0000-000000000007', 'T-3007');
insert into public.student_enrollments (student_id, major_id, level_id, cohort_id) values
  ('aaaaaaaa-0000-0000-0000-000000000006','55555555-5555-5555-5555-555555555551','66666666-6666-6666-6666-666666666661','77777777-7777-7777-7777-777777777771'),
  ('aaaaaaaa-0000-0000-0000-000000000008','55555555-5555-5555-5555-555555555553','66666666-6666-6666-6666-666666666663','77777777-7777-7777-7777-777777777773'),
  ('aaaaaaaa-0000-0000-0000-000000000007','55555555-5555-5555-5555-555555555552','66666666-6666-6666-6666-666666666662','77777777-7777-7777-7777-777777777772');

insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000001', r.id, '11111111-1111-1111-1111-111111111111' from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000002', r.id, '11111111-1111-1111-1111-111111111111' from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'aaaaaaaa-0000-0000-0000-000000000003', r.id, '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331' from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000006', r.id, '11111111-1111-1111-1111-111111111111' from public.roles r where r.key = 'student';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000008', r.id, '11111111-1111-1111-1111-111111111111' from public.roles r where r.key = 'student';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000007', r.id, '22222222-2222-2222-2222-222222222222' from public.roles r where r.key = 'student';
insert into public.delegate_assignments (profile_id, role_id, university_id, college_id, start_date)
select 'aaaaaaaa-0000-0000-0000-000000000004', r.id, '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', current_date - 30
from public.roles r where r.key = 'delegate';

insert into public.courses (id, university_id, college_id, code, name_ar) values
  ('20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', 'T-A101', 'مقرر أ1'),
  ('20000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', 'T-A201', 'مقرر أ2'),
  ('20000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', 'T-B101', 'مقرر ب1');
insert into public.course_offerings (id, course_id, university_id, college_id, major_id, level_id, cohort_id, academic_year_id, semester_id, instructor_name) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', '77777777-7777-7777-7777-777777777771', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'د. أ1'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555553', '66666666-6666-6666-6666-666666666663', '77777777-7777-7777-7777-777777777773', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'د. أ2'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', '55555555-5555-5555-5555-555555555552', '66666666-6666-6666-6666-666666666662', '77777777-7777-7777-7777-777777777772', '10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 'د. ب1');

-- ---------------------------------------------------------------------------
-- الموارد (كمالك) + كائنات التخزين + أحداث التقويم (مسودات)
-- ---------------------------------------------------------------------------
insert into public.resources (id, university_id, college_id, offering_id, major_id, level_id, cohort_id, title, resource_type, storage_path) values
  ('b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '30000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', '77777777-7777-7777-7777-777777777771', 'مورد طرح أ1', 'lecture', '11111111-1111-1111-1111-111111111111/res1.pdf'),
  ('b0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '30000000-0000-0000-0000-000000000003', '55555555-5555-5555-5555-555555555553', '66666666-6666-6666-6666-666666666663', '77777777-7777-7777-7777-777777777773', 'مورد طرح أ2', 'summary', '11111111-1111-1111-1111-111111111111/res3.pdf'),
  ('b0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', '30000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555552', '66666666-6666-6666-6666-666666666662', '77777777-7777-7777-7777-777777777772', 'مورد طرح ب1', 'book', '22222222-2222-2222-2222-222222222222/res2.pdf');

insert into storage.objects (bucket_id, name) values
  ('academic-files', '11111111-1111-1111-1111-111111111111/legacy.pdf'),
  ('academic-files', '22222222-2222-2222-2222-222222222222/legacy.pdf');

insert into public.academic_calendar_events (id, university_id, college_id, major_id, title, event_type, starts_at, status) values
  ('c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', null, null, 'حدث جامعي أ', 'event', now() + interval '10 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555553', 'حدث تخصص أ2', 'exam_period', now() + interval '20 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', null, null, 'مسودة جامعية أ', 'holiday', now() + interval '30 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000004', '22222222-2222-2222-2222-222222222222', null, null, 'حدث جامعي ب', 'event', now() + interval '10 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', null, 'حدث كلية أ1 (للحارس)', 'event', now() + interval '40 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', null, 'حدث كلية أ1 (لنشر ناجح)', 'event', now() + interval '41 days', 'draft');

select ok(true, 'جُهّزت الموارد والتخزين وأحداث التقويم');

-- ---------------------------------------------------------------------------
-- 1) النشر: مدير جامعة أ ينشر أحداثه، ومدير النظام ينشر حدث جامعة ب
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
update public.academic_calendar_events set status = 'published' where id in (
  'c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002');
select is((select count(*) from public.academic_calendar_events where status = 'published'), 2::bigint,
  'مدير جامعة أ: نشر حدثين في نطاقه');
select ok((select published_at is not null from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000001'),
  'حارس التقويم: ضبط published_at عند النشر');
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
update public.academic_calendar_events set status = 'published' where id = 'c0000000-0000-0000-0000-000000000004';
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000004' and status = 'published'), 1::bigint,
  'مدير النظام: نشر حدث جامعة ب');

-- ---------------------------------------------------------------------------
-- 2) موارد المكتبة: عزل الطالب
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select count(*) from public.resources), 1::bigint,
  'طالب أ1: يرى مورد طرحه فقط');
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000003'), 0::bigint,
  'طالب أ1: لا يرى مورد تخصص آخر في جامعته');
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000002'), 0::bigint,
  'طالب أ1: لا يرى مورد جامعة ب');
select throws_ok(
  $$ insert into public.resources (university_id, offering_id, title, storage_path)
     values ('11111111-1111-1111-1111-111111111111','30000000-0000-0000-0000-000000000001','مورد طالب','11111111-1111-1111-1111-111111111111/x.pdf') $$,
  '42501', NULL, 'طالب أ1: منع من إنشاء مورد');
-- التخزين: الطالب يقرأ ملف جامعته، ولا يقرأ جامعة أخرى، ولا يرفع.
select is(
  (select count(*) from storage.objects where bucket_id = 'academic-files'
     and name = '11111111-1111-1111-1111-111111111111/legacy.pdf'), 1::bigint,
  'طالب أ1: يقرأ ملف جامعته (ضمن الحاوية)');
select is(
  (select count(*) from storage.objects where bucket_id = 'academic-files'
     and name = '22222222-2222-2222-2222-222222222222/legacy.pdf'), 0::bigint,
  'طالب أ1: لا يقرأ ملف جامعة أخرى');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('academic-files', '11111111-1111-1111-1111-111111111111/stu.pdf') $$,
  '42501', NULL, 'طالب أ1: منع من رفع ملف (لا صلاحية أكاديمية/مكتبة)');

-- ---------------------------------------------------------------------------
-- 3) الطالب ب1: لا يرى موارد/ملفات جامعة أ
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000007","role":"authenticated"}';
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000001'), 0::bigint,
  'طالب ب1: لا يرى مورد جامعة أ');
select is(
  (select count(*) from storage.objects where bucket_id = 'academic-files'
     and name = '11111111-1111-1111-1111-111111111111/legacy.pdf'), 0::bigint,
  'طالب ب1: لا يقرأ ملف جامعة أ بمعرفة المسار');

-- ---------------------------------------------------------------------------
-- 4) الطالب أ2: يرى مورد تخصصه
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000008","role":"authenticated"}';
select is((select count(*) from public.resources), 1::bigint,
  'طالب أ2: يرى مورد طرحه فقط');

-- ---------------------------------------------------------------------------
-- 5) مدير جامعة أ: نطاقه فقط، ويكتب داخل نطاقه
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*) from public.resources), 2::bigint,
  'مدير جامعة أ: يرى موارد جامعته فقط (2)');
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000002'), 0::bigint,
  'مدير جامعة أ: لا يرى مورد جامعة ب');
insert into public.resources (university_id, offering_id, title, storage_path)
  values ('11111111-1111-1111-1111-111111111111','30000000-0000-0000-0000-000000000001','مورد جديد','11111111-1111-1111-1111-111111111111/new.pdf');
select is((select count(*) from public.resources where title = 'مورد جديد'), 1::bigint,
  'مدير جامعة أ: أنشأ مورداً داخل نطاقه');
select throws_ok(
  $$ insert into public.resources (university_id, offering_id, title, storage_path)
     values ('22222222-2222-2222-2222-222222222222','30000000-0000-0000-0000-000000000002','مورد خارجي','22222222-2222-2222-2222-222222222222/x.pdf') $$,
  '42501', NULL, 'مدير جامعة أ: منع من إنشاء مورد في جامعة ب');
-- التخزين: رفع داخل جامعته مسموح، وخارجها ممنوع.
insert into storage.objects (bucket_id, name)
  values ('academic-files', '11111111-1111-1111-1111-111111111111/new.pdf');
select is(
  (select count(*) from storage.objects where bucket_id = 'academic-files'
     and name = '11111111-1111-1111-1111-111111111111/new.pdf'), 1::bigint,
  'مدير جامعة أ: رفع ملفاً داخل جامعته');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('academic-files', '22222222-2222-2222-2222-222222222222/new.pdf') $$,
  '42501', NULL, 'مدير جامعة أ: منع من رفع ملف في جامعة ب');

-- ---------------------------------------------------------------------------
-- 6) مندوب أ1: يقرأ/يكتب في نطاق كليته فقط
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000001'), 1::bigint,
  'مندوب أ1: يرى مورد كليته');
select is((select count(*) from public.resources where id = 'b0000000-0000-0000-0000-000000000003'), 0::bigint,
  'مندوب أ1: لا يرى مورد كلية أ2');
insert into public.resources (university_id, offering_id, title, storage_path)
  values ('11111111-1111-1111-1111-111111111111','30000000-0000-0000-0000-000000000001','مورد مندوب','11111111-1111-1111-1111-111111111111/del.pdf');
select is((select count(*) from public.resources where title = 'مورد مندوب'), 1::bigint,
  'مندوب أ1: أنشأ مورداً داخل نطاقه');
select throws_ok(
  $$ insert into public.resources (university_id, offering_id, title, storage_path)
     values ('11111111-1111-1111-1111-111111111111','30000000-0000-0000-0000-000000000003','مورد خارج نطاقه','11111111-1111-1111-1111-111111111111/del2.pdf') $$,
  '42501', NULL, 'مندوب أ1: منع من إنشاء مورد في كلية أ2');

-- ---------------------------------------------------------------------------
-- 7) حارس نطاق المورد + قيد مسار التخزين (كمالك)
-- ---------------------------------------------------------------------------
reset role;
insert into public.resources (id, university_id, college_id, offering_id, title, storage_path)
  values ('b0000000-0000-0000-0000-0000000000aa', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', '30000000-0000-0000-0000-000000000001', 'مورد مُزيف النطاق', '11111111-1111-1111-1111-111111111111/spoof.pdf');
select is((select university_id from public.resources where id = 'b0000000-0000-0000-0000-0000000000aa'), '11111111-1111-1111-1111-111111111111'::uuid,
  'الحارس: اشتقّ university_id من الطرح (رفض القيمة المزوّرة)');
select is((select college_id from public.resources where id = 'b0000000-0000-0000-0000-0000000000aa'), '33333333-3333-3333-3333-333333333331'::uuid,
  'الحارس: اشتقّ college_id من الطرح');
select throws_ok(
  $$ insert into public.resources (university_id, offering_id, title, storage_path)
     values ('11111111-1111-1111-1111-111111111111','30000000-0000-0000-0000-000000000001','مسار خاطئ','22222222-2222-2222-2222-222222222222/bad.pdf') $$,
  '23514', NULL, 'قيد: مسار المورد لا يطابق مجلد جامعته مرفوض');

-- ---------------------------------------------------------------------------
-- 8) التقويم: عزل الطالب والإداري
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select count(*) from public.academic_calendar_events), 1::bigint,
  'طالب أ1: يرى الحدث الجامعي المنشور فقط');
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000002'), 0::bigint,
  'طالب أ1: لا يرى حدث تخصص آخر');
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000003'), 0::bigint,
  'طالب أ1: لا يرى المسودة');
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000004'), 0::bigint,
  'طالب أ1: لا يرى حدث جامعة ب');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000008","role":"authenticated"}';
select is((select count(*) from public.academic_calendar_events), 2::bigint,
  'طالب أ2: يرى الحدث الجامعي + حدث تخصصه');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*) from public.academic_calendar_events), 5::bigint,
  'مدير جامعة أ: يرى كل أحداث جامعته (منشور + مسودة)');
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000004'), 0::bigint,
  'مدير جامعة أ: لا يرى حدث جامعة ب');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, event_type, starts_at)
     values ('22222222-2222-2222-2222-222222222222','خارجي','event', now()) $$,
  '42501', NULL, 'مدير جامعة أ: منع من إنشاء حدث في جامعة ب');

-- ---------------------------------------------------------------------------
-- 9) مسؤول كلية أ1: ينشئ/ينشر داخل كليته فقط، ولا ينشئ حدثاً جامعياً
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, event_type, starts_at)
     values ('11111111-1111-1111-1111-111111111111','جامعي من كلية','event', now()) $$,
  '42501', NULL, 'مسؤول كلية أ1: منع من إنشاء حدث جامعي (لا يغطّي الجامعة)');
insert into public.academic_calendar_events (id, university_id, college_id, title, event_type, starts_at)
  values ('c0000000-0000-0000-0000-0000000000aa', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', 'حدث كليتي', 'event', now() + interval '50 days');
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-0000000000aa'), 1::bigint,
  'مسؤول كلية أ1: أنشأ حدثاً في نطاق كليته');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, college_id, title, event_type, starts_at)
     values ('11111111-1111-1111-1111-111111111111','33333333-3333-3333-3333-333333333333','كلية أ2','event', now()) $$,
  '42501', NULL, 'مسؤول كلية أ1: منع من إنشاء حدث في كلية أ2');
-- نشر ناجح داخل كليته.
update public.academic_calendar_events set status = 'published' where id = 'c0000000-0000-0000-0000-000000000006';
select is((select count(*) from public.academic_calendar_events where id = 'c0000000-0000-0000-0000-000000000006' and status = 'published'), 1::bigint,
  'مسؤول كلية أ1: نشر حدثاً في نطاقه');

-- ---------------------------------------------------------------------------
-- 10) حارس نشر التقويم: يُعزل بحذف calendar.publish من مسؤول الكلية
-- ---------------------------------------------------------------------------
reset role;
delete from public.role_permissions rp
using public.roles r, public.permissions p
where rp.role_id = r.id and rp.permission_id = p.id
  and r.key = 'college_admin' and p.key = 'calendar.publish';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ update public.academic_calendar_events set status = 'published'
     where id = 'c0000000-0000-0000-0000-000000000005' $$,
  '42501', NULL, 'حارس التقويم: النشر بلا صلاحية calendar.publish مرفوض');

-- ---------------------------------------------------------------------------
-- 11) قيد سلسلة النطاق (كمالك): تخصص بلا كلية مرفوض
-- ---------------------------------------------------------------------------
reset role;
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, major_id, title, event_type, starts_at)
     values ('11111111-1111-1111-1111-111111111111','55555555-5555-5555-5555-555555555551','سلسلة مكسورة','event', now()) $$,
  '23514', NULL, 'قيد: حدث بتخصص دون كلية مرفوض');

select * from finish();
rollback;
