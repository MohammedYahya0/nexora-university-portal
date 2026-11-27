-- =============================================================================
-- supabase/tests/03_enrollment_history_test.sql
-- اختبارات الانتساب الأكاديمي:
--   * قيود النطاق المتسلسل (المستوى يتبع التخصص، الدفعة تتبع المستوى...).
--   * انتساب سارٍ واحد فقط لكل طالب.
--   * الاحتفاظ بالسجل التاريخي عند الترقية/النقل.
--   * إجراء set_student_enrollment (RPC) يغلق السابق ويُنشئ الجديد ويسجّل العملية.
--
-- التشغيل: supabase test db
-- ⚠️ لم يُشغَّل بعد — غير مُتحقَّق منه.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- تجهيز البيانات
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة اختبار أ', 'T-UA');
insert into public.colleges (id, university_id, name, code) values
  ('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'كلية أ', 'T-CA');
insert into public.majors (id, college_id, name, code) values
  ('55555555-5555-5555-5555-555555555551', '33333333-3333-3333-3333-333333333331', 'تخصص أ', 'T-MA');
insert into public.levels (id, major_id, ordinal, name) values
  ('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', 1, 'المستوى الأول'),
  ('66666666-6666-6666-6666-666666666662', '55555555-5555-5555-5555-555555555551', 2, 'المستوى الثاني');
insert into public.cohorts (id, level_id, name) values
  ('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 'دفعة المستوى الأول'),
  ('77777777-7777-7777-7777-777777777772', '66666666-6666-6666-6666-666666666662', 'دفعة المستوى الثاني');
insert into public.sections (id, cohort_id, code) values
  ('88888888-8888-8888-8888-888888888881', '77777777-7777-7777-7777-777777777771', 'A');

-- مستخدم + ملف شخصي + سجل طالب
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  'aaaaaaaa-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'student.a@example.test',
  crypt('test-password', gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}',
  '{"full_name":"طالب اختبار أ"}', now(), now()
);
insert into public.students (id, student_number)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'T-0001');

select ok(true, 'جُهّزت بيانات الاختبار (طالب + هيكل أكاديمي)');

-- ---------------------------------------------------------------------------
-- 1) قيود النطاق المتسلسل: دفعة من مستوى آخر مع مستوى مختلف
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.student_enrollments (student_id, major_id, level_id, cohort_id)
     values ('aaaaaaaa-0000-0000-0000-000000000001',
             '55555555-5555-5555-5555-555555555551',
             '66666666-6666-6666-6666-666666666661',
             '77777777-7777-7777-7777-777777777772') $$,
  '23503', NULL, 'FK مركّب: رفض دفعة لا تتبع المستوى المحدد');

-- ---------------------------------------------------------------------------
-- 2) انتساب سارٍ واحد فقط لكل طالب
-- ---------------------------------------------------------------------------
insert into public.student_enrollments (student_id, major_id, level_id, cohort_id, section_id)
values ('aaaaaaaa-0000-0000-0000-000000000001',
        '55555555-5555-5555-5555-555555555551',
        '66666666-6666-6666-6666-666666666661',
        '77777777-7777-7777-7777-777777777771',
        '88888888-8888-8888-8888-888888888881');

select throws_ok(
  $$ insert into public.student_enrollments (student_id, major_id, level_id, cohort_id)
     values ('aaaaaaaa-0000-0000-0000-000000000001',
             '55555555-5555-5555-5555-555555555551',
             '66666666-6666-6666-6666-666666666661',
             '77777777-7777-7777-7777-777777777771') $$,
  '23505', NULL, 'فهرس فريد جزئي: رفض انتساباً سارياً ثانياً للطالب');

-- ---------------------------------------------------------------------------
-- 3) CHECK: انتساب سارٍ لا يحمل تاريخ نهاية
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update public.student_enrollments set end_date = current_date
     where student_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'active' $$,
  '23514', NULL, 'CHECK: رفض انتساباً سارياً بتاريخ نهاية');

-- ---------------------------------------------------------------------------
-- 4) الاحتفاظ بالسجل التاريخي: إغلاق السابق ثم إنشاء جديد
-- ---------------------------------------------------------------------------
update public.student_enrollments
   set status = 'transferred', end_date = current_date
 where student_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'active';

insert into public.student_enrollments (student_id, major_id, level_id, cohort_id)
values ('aaaaaaaa-0000-0000-0000-000000000001',
        '55555555-5555-5555-5555-555555555551',
        '66666666-6666-6666-6666-666666666662',
        '77777777-7777-7777-7777-777777777772');

select is(
  (select count(*) from public.student_enrollments
   where student_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  2::bigint,
  'بقي السجل السابق محفوظاً بعد الانتقال');

select is(
  (select count(*) from public.student_enrollments
   where student_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'active'),
  1::bigint,
  'يوجد انتساب سارٍ واحد فقط بعد الانتقال');

-- ---------------------------------------------------------------------------
-- 5) إجراء set_student_enrollment (RPC): صلاحية + إغلاق + تدقيق
-- ---------------------------------------------------------------------------
-- إنشاء مستخدم إداري ومنحه دور مدير النظام مباشرة (كمالك الجداول).
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  'aaaaaaaa-0000-0000-0000-0000000000ad',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'admin@example.test',
  crypt('test-password', gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}',
  '{"full_name":"مدير اختبار"}', now(), now()
);
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-0000000000ad', r.id, '11111111-1111-1111-1111-111111111111'
from public.roles r where r.key = 'system_admin';

set local role authenticated;
set local "request.jwt.claims" =
  '{"sub":"aaaaaaaa-0000-0000-0000-0000000000ad","role":"authenticated"}';

select lives_ok(
  $$ select public.set_student_enrollment(
       'aaaaaaaa-0000-0000-0000-000000000001',
       '55555555-5555-5555-5555-555555555551',
       '66666666-6666-6666-6666-666666666661',
       '77777777-7777-7777-7777-777777777771',
       null,
       'إعادة للمستوى الأول'
     ) $$,
  'مدير النظام ينفّذ set_student_enrollment بنجاح');

select is(
  (select count(*) from public.student_enrollments
   where student_id = 'aaaaaaaa-0000-0000-0000-000000000001' and status = 'active'),
  1::bigint,
  'RPC أبقى انتساباً سارياً واحداً فقط');

select ok(
  (select count(*) from public.audit_logs where action = 'enrollment.set') >= 1,
  'RPC سجّل العملية في audit_logs');

-- مستخدم غير مخوّل لا يستطيع تنفيذ الإجراء.
set local "request.jwt.claims" =
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';

select throws_ok(
  $$ select public.set_student_enrollment(
       'aaaaaaaa-0000-0000-0000-000000000001',
       '55555555-5555-5555-5555-555555555551',
       '66666666-6666-6666-6666-666666666661',
       '77777777-7777-7777-7777-777777777771'
     ) $$,
  '42501', NULL, 'الطالب لا يستطيع إدارة انتسابه عبر RPC');

reset role;

select * from finish();
rollback;
