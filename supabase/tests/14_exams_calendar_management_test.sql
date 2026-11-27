-- =============================================================================
-- supabase/tests/14_exams_calendar_management_test.sql
-- المرحلة الرابعة — المرحلة الفرعية G: سلامة الاختبارات والتقويم ونطاقهما.
--
-- يغطّي ما تعتمد عليه طبقة الإدارة (Server Actions) والواجهات:
--   * exams: قيود CHECK/FK، انتقالات الحالة (إلغاء/أرشفة)، وعزل RLS
--     للطالب حسب الانتساب وللإداري حسب النطاق، مع منع الكتابة خارج النطاق.
--   * academic_calendar_events: قيود العنوان/النوع/النافذة/الحالة/النطاق،
--     حارس النشر (published_at)، وظهور المنشور فقط ضمن نطاق المشاهد.
--   * لا سياسات DELETE: الإلغاء/الأرشفة بدل الحذف النهائي.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 14
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز: هيكل أكاديمي وطرحان في جامعة أ وطرح في جامعة ب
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
insert into public.courses (id, university_id, college_id, code, name_ar) values
  ('20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', 'T-A101', 'مقرر أ1'),
  ('20000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', 'T-A201', 'مقرر أ2'),
  ('20000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', 'T-B101', 'مقرر ب1');
insert into public.course_offerings
  (id, course_id, university_id, college_id, major_id, level_id, cohort_id, academic_year_id, semester_id)
values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', '77777777-7777-7777-7777-777777777771', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555553', '66666666-6666-6666-6666-666666666663', '77777777-7777-7777-7777-777777777773', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333332', '55555555-5555-5555-5555-555555555552', '66666666-6666-6666-6666-666666666662', '77777777-7777-7777-7777-777777777772', '10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.sys@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير النظام"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.uni@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير جامعة أ"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.col@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مسؤول كلية أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.stua1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.stua2@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ2"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p14.stub1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب ب1"}',now(),now());

insert into public.students (id, student_number) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'T-4016'),
  ('aaaaaaaa-0000-0000-0000-000000000008', 'T-4018'),
  ('aaaaaaaa-0000-0000-0000-000000000007', 'T-4017');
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

-- الاختبارات (كمالك: الغرض سلامة القيود ثم يُختبر العزل أدناه)
insert into public.exams (id, offering_id, exam_type, title, exam_date, start_time, end_time, duration_minutes, location, status, created_by) values
  ('e0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'midterm', 'اختبار أ1', '2026-12-01', '08:00', '09:30', 90, 'قاعة 1', 'scheduled', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('e0000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003', 'final', 'اختبار أ2', '2026-12-02', '10:00', '12:00', 120, 'قاعة 2', 'scheduled', 'aaaaaaaa-0000-0000-0000-000000000002'),
  ('e0000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 'quiz', 'اختبار ب1', '2026-12-03', null, null, null, null, 'scheduled', 'aaaaaaaa-0000-0000-0000-000000000001');

-- أحداث التقويم: تُدرج كلها كمسودات (حارس النشر يشترط calendar.publish حتى عند INSERT)،
-- ثم يُنشر كل حدث أدناه تحت دور مُصرَّح به في قسم مستقل.
insert into public.academic_calendar_events (id, university_id, college_id, title, event_type, starts_at, status) values
  ('c0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', null, 'بداية الفصل في أ', 'semester_start', now() + interval '5 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', 'حدث كلية أ1', 'event', now() + interval '6 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', null, 'حدث جامعة ب', 'event', now() + interval '7 days', 'draft'),
  ('c0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', null, 'إجازة في أ', 'holiday', now() + interval '8 days', 'draft');

select ok(true, 'جُهّزت البنية والاختبارات وأحداث التقويم');

-- ---------------------------------------------------------------------------
-- 1) سلامة بيانات الاختبارات (قيود تُطبَّقها طبقة التحقق على الخادم أيضاً)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.exams (offering_id, exam_type, exam_date)
     values ('30000000-0000-0000-0000-000000000001', 'weird', '2026-12-10') $$,
  '23514', NULL, 'منع نوع اختبار غير معروف');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date, start_time, end_time)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-10', '11:00', '10:00') $$,
  '23514', NULL, 'منع نهاية اختبار قبل بدايته');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date, duration_minutes)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-10', 0) $$,
  '23514', NULL, 'منع مدة اختبار غير موجبة');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date, title)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-10', repeat('X', 201)) $$,
  '23514', NULL, 'منع عنوان اختبار أطول من ٢٠٠ حرف');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date, location)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-10', repeat('X', 151)) $$,
  '23514', NULL, 'منع مكان اختبار أطول من ١٥٠ حرفاً');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date, status)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-10', 'weird') $$,
  '23514', NULL, 'منع حالة اختبار غير معروفة');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date)
     values ('99999999-9999-9999-9999-999999999999', '2026-12-10') $$,
  '23503', NULL, 'منع اختبار لطرح غير موجود');

-- انتقالات الحالة (لا حذف نهائي)
update public.exams set status = 'cancelled' where id = 'e0000000-0000-0000-0000-000000000002';
select is((select status from public.exams where id = 'e0000000-0000-0000-0000-000000000002'),
  'cancelled', 'إلغاء الاختبار تغيير حالة وليس حذفاً');
update public.exams set status = 'scheduled' where id = 'e0000000-0000-0000-0000-000000000002';
update public.exams set status = 'archived' where id = 'e0000000-0000-0000-0000-000000000002';
select is((select status from public.exams where id = 'e0000000-0000-0000-0000-000000000002'),
  'archived', 'أرشفة الاختبار مقبولة');
select is((select count(*) from public.exams), 3::bigint, 'الاختبارات تبقى بعد الإلغاء والأرشفة');

-- ---------------------------------------------------------------------------
-- 2) عزل الاختبارات (RLS)
-- ---------------------------------------------------------------------------
set local role authenticated;

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select count(*) from public.exams), 1::bigint, 'طالب أ1: يرى اختبار طرحه فقط');
select is((select count(*) from public.exams where id = 'e0000000-0000-0000-0000-000000000001'),
  1::bigint, 'طالب أ1: يرى اختبار انتسابه');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date)
     values ('30000000-0000-0000-0000-000000000001', '2026-12-20') $$,
  '42501', NULL, 'منع الطالب من إنشاء اختبار');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000008","role":"authenticated"}';
select is((select count(*) from public.exams), 1::bigint, 'طالب أ2: لا يرى اختبار أ1 ولا ب1');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*) from public.exams where id = 'e0000000-0000-0000-0000-000000000001'),
  1::bigint, 'مسؤول كلية أ1: يرى اختبار كليته');
select is((select count(*) from public.exams where id = 'e0000000-0000-0000-0000-000000000003'),
  0::bigint, 'مسؤول كلية أ1: لا يرى اختبار جامعة ب');
select throws_ok(
  $$ insert into public.exams (offering_id, exam_date)
     values ('30000000-0000-0000-0000-000000000003', '2026-12-20') $$,
  '42501', NULL, 'منع مسؤول كلية أ1 من إنشاء اختبار لكلية أ2');
insert into public.exams (offering_id, exam_type, exam_date, status)
  values ('30000000-0000-0000-0000-000000000001', 'quiz', '2026-12-21', 'scheduled');
select is((select count(*) from public.exams where exam_date = '2026-12-21'), 1::bigint,
  'مسؤول كلية أ1: أنشأ اختباراً داخل نطاقه');

-- ---------------------------------------------------------------------------
-- 3) سلامة بيانات أحداث التقويم
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, starts_at)
     values ('11111111-1111-1111-1111-111111111111', 'ق', now()) $$,
  '23514', NULL, 'منع عنوان حدث أقصر من حرفين');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, event_type, starts_at)
     values ('11111111-1111-1111-1111-111111111111', 'حدث.whatsapp', 'weird', now()) $$,
  '23514', NULL, 'منع نوع حدث غير معروف');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, starts_at, ends_at)
     values ('11111111-1111-1111-1111-111111111111', 'حدث زمني', now(), now() - interval '1 day') $$,
  '23514', NULL, 'منع نهاية حدث قبل بدايته');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, starts_at, status)
     values ('11111111-1111-1111-1111-111111111111', 'حدث حالة', now(), 'weird') $$,
  '23514', NULL, 'منع حالة حدث غير معروفة');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, major_id, title, starts_at)
     values ('11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555551', 'تخصص بلا كلية', now()) $$,
  '23514', NULL, 'منع تخصص في حدث بلا كلية (سلسلة النطاق)');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, college_id, major_id, title, starts_at)
     values ('11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '55555555-5555-5555-5555-555555555553', 'تخصص من كلية أخرى', now()) $$,
  '23503', NULL, 'منع تخصص لا يتبع كلية الحدث (FK مركّب)');

-- ---------------------------------------------------------------------------
-- 4) حارس النشر وظهور الأحداث
-- ---------------------------------------------------------------------------
-- مدير جامعة أ ينشر أحداثه الجامعية (1 و4)
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
update public.academic_calendar_events set status = 'published'
  where id in ('c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000004');
select ok((select published_at is not null from public.academic_calendar_events
  where id = 'c0000000-0000-0000-0000-000000000001'), 'حارس التقويم: ضبط published_at عند النشر');

-- رفض النشر بلا صلاحية: سحب calendar.publish من مدير الكلية، ثم محاولة نشر حدث كليته (2)
reset role;
delete from public.role_permissions rp
using public.roles r, public.permissions p
where rp.role_id = r.id and rp.permission_id = p.id
  and r.key = 'college_admin' and p.key = 'calendar.publish';
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ update public.academic_calendar_events set status = 'published'
     where id = 'c0000000-0000-0000-0000-000000000002' $$,
  '42501', NULL, 'حارس التقويم: النشر بلا صلاحية calendar.publish مرفوض');

-- النشر الناجح لنفس الحدث بمدير الجامعة
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
update public.academic_calendar_events set status = 'published'
  where id = 'c0000000-0000-0000-0000-000000000002';

-- طالب أ1: يرى الأحداث المنشورة في جامعته (1، 2، 4)، ولا يرى المسودة (3) ولا حدث ب
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select count(*) from public.academic_calendar_events), 3::bigint,
  'طالب أ1: يرى الأحداث المنشورة في جامعته فقط');
select is((select count(*) from public.academic_calendar_events where status = 'draft'), 0::bigint,
  'طالب أ1: لا يرى المسودات');
select throws_ok(
  $$ insert into public.academic_calendar_events (university_id, title, starts_at)
     values ('11111111-1111-1111-1111-111111111111', 'حدث من طالب', now()) $$,
  '42501', NULL, 'منع الطالب من إنشاء حدث تقويم');

-- مدير النظام ينشر حدث جامعة ب (3)، ثم طالب ب1 يراه وحده
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
update public.academic_calendar_events set status = 'published'
  where id = 'c0000000-0000-0000-0000-000000000003';
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000007","role":"authenticated"}';
select is((select count(*) from public.academic_calendar_events), 1::bigint,
  'طالب ب1: لا يرى أحداث جامعة أ بعد نشر حدث جامعته');

-- ---------------------------------------------------------------------------
-- 5) لا حذف نهائي
-- ---------------------------------------------------------------------------
reset role;
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'exams' and cmd = 'DELETE'),
  0::bigint, 'لا توجد سياسة DELETE على exams');
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'academic_calendar_events' and cmd = 'DELETE'),
  0::bigint, 'لا توجد سياسة DELETE على academic_calendar_events');

select * from finish();
rollback;
