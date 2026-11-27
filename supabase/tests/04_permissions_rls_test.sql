-- =============================================================================
-- supabase/tests/04_permissions_rls_test.sql
-- اختبارات الصلاحيات والعزل (RLS): مستخدمان في جامعتين، واختبار SELECT/INSERT/
-- UPDATE/DELETE، ومنع التصعيد الذاتي، وعدم تجاوز النطاق بمعرّف معروف.
--
-- التشغيل: supabase test db
-- ⚠️ لم يُشغَّل بعد — غير مُتحقَّق منه.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- تجهيز الهيكل: جامعتان
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة أ', 'T-UA'),
  ('22222222-2222-2222-2222-222222222222', 'جامعة ب', 'T-UB');
insert into public.colleges (id, university_id, name, code) values
  ('33333333-3333-3333-3333-333333333331', '11111111-1111-1111-1111-111111111111', 'كلية أ', 'T-CA'),
  ('33333333-3333-3333-3333-333333333332', '22222222-2222-2222-2222-222222222222', 'كلية ب', 'T-CB');
insert into public.majors (id, college_id, name, code) values
  ('55555555-5555-5555-5555-555555555551', '33333333-3333-3333-3333-333333333331', 'تخصص أ', 'T-MA'),
  ('55555555-5555-5555-5555-555555555552', '33333333-3333-3333-3333-333333333332', 'تخصص ب', 'T-MB');
insert into public.levels (id, major_id, ordinal, name) values
  ('66666666-6666-6666-6666-666666666661', '55555555-5555-5555-5555-555555555551', 1, 'المستوى الأول'),
  ('66666666-6666-6666-6666-666666666662', '55555555-5555-5555-5555-555555555552', 1, 'المستوى الأول');
insert into public.cohorts (id, level_id, name) values
  ('77777777-7777-7777-7777-777777777771', '66666666-6666-6666-6666-666666666661', 'دفعة أ'),
  ('77777777-7777-7777-7777-777777777772', '66666666-6666-6666-6666-666666666662', 'دفعة ب');

-- ---------------------------------------------------------------------------
-- تجهيز المستخدمين
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','sys@example.test',   crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مدير النظام"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','uni@example.test',   crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مدير جامعة أ"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','col@example.test',   crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مسؤول كلية أ"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','del@example.test',   crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مندوب أ"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','delx@example.test',  crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مندوب منتهٍ"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','stu.a@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"طالب أ"}', now(), now()),
  ('aaaaaaaa-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','stu.b@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"طالب ب"}', now(), now());

insert into public.students (id, student_number) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'T-0006'),
  ('aaaaaaaa-0000-0000-0000-000000000007', 'T-0007');

insert into public.student_enrollments (student_id, major_id, level_id, cohort_id) values
  ('aaaaaaaa-0000-0000-0000-000000000006','55555555-5555-5555-5555-555555555551','66666666-6666-6666-6666-666666666661','77777777-7777-7777-7777-777777777771'),
  ('aaaaaaaa-0000-0000-0000-000000000007','55555555-5555-5555-5555-555555555552','66666666-6666-6666-6666-666666666662','77777777-7777-7777-7777-777777777772');

-- إسناد الأدوار (كمالك الجداول، لتجاوز RLS في التجهيز).
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'aaaaaaaa-0000-0000-0000-000000000001', r.id, '11111111-1111-1111-1111-111111111111', null
from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'aaaaaaaa-0000-0000-0000-000000000002', r.id, '11111111-1111-1111-1111-111111111111', null
from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'aaaaaaaa-0000-0000-0000-000000000003', r.id, '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331'
from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000006', r.id, '11111111-1111-1111-1111-111111111111'
from public.roles r where r.key = 'student';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000007', r.id, '22222222-2222-2222-2222-222222222222'
from public.roles r where r.key = 'student';

insert into public.delegate_assignments (profile_id, role_id, university_id, college_id, start_date, end_date)
select 'aaaaaaaa-0000-0000-0000-000000000004', r.id, '11111111-1111-1111-1111-111111111111',
       '33333333-3333-3333-3333-333333333331', current_date - 30, null
from public.roles r where r.key = 'delegate';
insert into public.delegate_assignments (profile_id, role_id, university_id, college_id, start_date, end_date)
select 'aaaaaaaa-0000-0000-0000-000000000005', r.id, '11111111-1111-1111-1111-111111111111',
       '33333333-3333-3333-3333-333333333331', current_date - 60, current_date - 1
from public.roles r where r.key = 'delegate';

select ok(true, 'جُهّزت بيانات الصلاحيات (7 مستخدمين + جامعتان)');

-- ---------------------------------------------------------------------------
-- 1) غير المصادق (anon) لا يقرأ بيانات خاصة
-- ---------------------------------------------------------------------------
set local role anon;
set local "request.jwt.claims" = '{"role":"anon"}';
select is((select count(*) from public.profiles), 0::bigint,
  'anon: لا يقرأ أي ملف شخصي');
select is((select count(*) from public.student_enrollments), 0::bigint,
  'anon: لا يقرأ أي انتساب أكاديمي');
reset role;

-- ---------------------------------------------------------------------------
-- 2) الطالب: نفسه فقط (SELECT) ولا يعبر إلى الجامعة الأخرى
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';

select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000006'), 1::bigint,
  'طالب أ: يقرأ ملفه الشخصي');
select is((select count(*) from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000007'), 0::bigint,
  'طالب أ: لا يقرأ ملف طالب الجامعة الأخرى بمعرّف معروف');
select is((select count(*) from public.student_enrollments where student_id = 'aaaaaaaa-0000-0000-0000-000000000007'), 0::bigint,
  'طالب أ: لا يقرأ انتساب طالب آخر');

-- 3) الطالب لا يستطيع إضافة دور إداري لنفسه (INSERT ممنوع)
select throws_ok(
  $$ insert into public.role_assignments (profile_id, role_id, university_id)
     select 'aaaaaaaa-0000-0000-0000-000000000006', id, '11111111-1111-1111-1111-111111111111'
     from public.roles where key = 'system_admin' $$,
  '42501', NULL, 'طالب أ: منع من إسناد دور إداري لنفسه');

-- 4) الطالب لا يستطيع تغيير حالة الملف (UPDATE محمي بالـTrigger)
select throws_ok(
  $$ update public.profiles set status = 'suspended'
     where id = 'aaaaaaaa-0000-0000-0000-000000000006' $$,
  '42501', NULL, 'طالب أ: منع من تغيير حالة حسابه');

-- ---------------------------------------------------------------------------
-- 5) مندوب الكلية: يقرأ ضمن نطاقه فقط
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*) from public.students where id = 'aaaaaaaa-0000-0000-0000-000000000006'), 1::bigint,
  'مندوب أ: يقرأ طالب كلية أ');
select is((select count(*) from public.students where id = 'aaaaaaaa-0000-0000-0000-000000000007'), 0::bigint,
  'مندوب أ: لا يقرأ طالب كلية أخرى');

-- 6) مندوب منتهي التكليف: فقد صلاحياته
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000005","role":"authenticated"}';
select is((select count(*) from public.students), 0::bigint,
  'مندوب منتهٍ: لا يقرأ أي طالب');
select is((select count(*) from public.colleges), 0::bigint,
  'مندوب منتهٍ: لا يقرأ أي كلية');

-- ---------------------------------------------------------------------------
-- 7) مسؤول الكلية: لا يعدّل كلية أخرى، ولا يغيّر النطاق
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';

update public.colleges set name = 'اسم مُخترق' where id = '33333333-3333-3333-3333-333333333332';
select is(
  (select count(*) from public.colleges where id = '33333333-3333-3333-3333-333333333332' and name = 'اسم مُخترق'),
  0::bigint, 'مسؤول كلية أ: لم يعدّل كلية ب');

select throws_ok(
  $$ update public.colleges set university_id = '22222222-2222-2222-2222-222222222222'
     where id = '33333333-3333-3333-3333-333333333331' $$,
  '42501', NULL, 'مسؤول كلية أ: منع من نقل كليته إلى جامعة أخرى (تجاوز النطاق)');

-- منع تغيير الأعمدة المُعرِّفة للنطاق في بقية المستويات الهرمية:
select throws_ok(
  $$ update public.majors set college_id = '33333333-3333-3333-3333-333333333332'
     where id = '55555555-5555-5555-5555-555555555551' $$,
  '42501', NULL, 'مسؤول كلية أ: منع من نقل تخصصه إلى كلية أخرى');

select throws_ok(
  $$ update public.levels set major_id = '55555555-5555-5555-5555-555555555552'
     where id = '66666666-6666-6666-6666-666666666661' $$,
  '42501', NULL, 'مسؤول كلية أ: منع من نقل مستواه إلى تخصص آخر');

select throws_ok(
  $$ update public.cohorts set level_id = '66666666-6666-6666-6666-666666666662'
     where id = '77777777-7777-7777-7777-777777777771' $$,
  '42501', NULL, 'مسؤول كلية أ: منع من نقل دفعته إلى مستوى آخر');

-- 8) DELETE ممنوع (لا سياسة حذف): السجل يبقى
delete from public.colleges where id = '33333333-3333-3333-3333-333333333331';
select is(
  (select count(*) from public.colleges where id = '33333333-3333-3333-3333-333333333331'),
  1::bigint, 'مسؤول كلية أ: الحذف النهائي ممنوع والسجل باقٍ');

-- ---------------------------------------------------------------------------
-- 9) مدير جامعة أ: لا يدير الجامعة ب
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*) from public.colleges where id = '33333333-3333-3333-3333-333333333332'), 0::bigint,
  'مدير جامعة أ: لا يقرأ كلية الجامعة ب');
select throws_ok(
  $$ insert into public.colleges (university_id, name, code)
     values ('22222222-2222-2222-2222-222222222222', 'كلية مُقحمة', 'T-X') $$,
  '42501', NULL, 'مدير جامعة أ: منع من الإنشاء في الجامعة ب');

-- ---------------------------------------------------------------------------
-- 10) مدير النظام: يرى كل شيء
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*) from public.colleges
           where id in ('33333333-3333-3333-3333-333333333331',
                        '33333333-3333-3333-3333-333333333332')), 2::bigint,
  'مدير النظام: يرى كليتي الجامعتين');

reset role;
select * from finish();
rollback;
