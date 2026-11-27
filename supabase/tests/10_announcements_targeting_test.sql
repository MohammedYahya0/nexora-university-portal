-- =============================================================================
-- supabase/tests/10_announcements_targeting_test.sql
-- المرحلة الرابعة — المرحلة الفرعية B: الإعلانات + الاستهداف + حارس النشر.
--
-- يغطّي:
--   * الظهور: منشور + نافذة + (جامعي لعموم الجامعة | موجّه بمطابقة الاستهداف).
--   * عزل الطالب: يرى الإعلان الجامعي وإعلان استهدافه فقط (لا إعلان تخصص آخر).
--   * الإداري/المندوب: إدارة ضمن النطاق فقط.
--   * منع إنشاء إعلان جامعي من مسؤول كلية (لا يغطّي الجامعة).
--   * حارس النشر: يتطلب announcements.publish (يُعزل بحذف الصلاحية داخل المعاملة).
--   * قيد announcement_targets_not_empty_chk (23514) ومنع الحذف النهائي.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 10
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز: جامعتان + كلية ثانية داخل جامعة أ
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

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.sys@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير النظام"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.uni@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير جامعة أ"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.col@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مسؤول كلية أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.del@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مندوب كلية أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.stu.a1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ1"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.stu.a2@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ2"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p10.stu.b1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب ب1"}',now(),now());

insert into public.students (id, student_number) values
  ('aaaaaaaa-0000-0000-0000-000000000006', 'T-2006'),
  ('aaaaaaaa-0000-0000-0000-000000000008', 'T-2008'),
  ('aaaaaaaa-0000-0000-0000-000000000007', 'T-2007');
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

-- ---------------------------------------------------------------------------
-- الإعلانات (كمالك؛ تُدرج كمسودة ثم تُنشر بهوية مصرّح لها)
-- ---------------------------------------------------------------------------
insert into public.announcements (id, university_id, title, body, status, audience_scope) values
  ('a0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'إعلان جامعي أ', 'نص', 'draft', 'university'),
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'إعلان لتخصص أ2', 'نص', 'draft', 'targeted'),
  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'إعلان لدفعة أ1', 'نص', 'draft', 'targeted'),
  ('a0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'مسودة جامعية أ', 'نص', 'draft', 'university'),
  ('a0000000-0000-0000-0000-000000000005', '22222222-2222-2222-2222-222222222222', 'إعلان جامعي ب', 'نص', 'draft', 'university'),
  ('a0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', 'مسودة موجّهة أ1 (لحارس النشر)', 'نص', 'draft', 'targeted'),
  ('a0000000-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', 'مسودة موجّهة أ1 (لنشر ناجح)', 'نص', 'draft', 'targeted');

insert into public.announcement_targets (announcement_id, university_id, college_id, major_id) values
  ('a0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555553');
insert into public.announcement_targets (announcement_id, university_id, college_id, major_id, level_id, cohort_id) values
  ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331', '55555555-5555-5555-5555-555555555551', '66666666-6666-6666-6666-666666666661', '77777777-7777-7777-7777-777777777771');
insert into public.announcement_targets (announcement_id, university_id, college_id) values
  ('a0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331');
insert into public.announcement_targets (announcement_id, university_id, college_id) values
  ('a0000000-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331');

select ok(true, 'جُهّزت الإعلانات والاستهدافات (مسودات)');

-- ---------------------------------------------------------------------------
-- 1) النشر: مدير جامعة أ ينشر إعلاناته، ومدير النظام ينشر إعلان جامعة ب
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
update public.announcements set status = 'published' where id in (
  'a0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000002',
  'a0000000-0000-0000-0000-000000000003');
select is((select count(*) from public.announcements where status = 'published'), 3::bigint,
  'مدير جامعة أ: نشر 3 إعلانات في نطاقه');
select ok((select published_at is not null from public.announcements where id = 'a0000000-0000-0000-0000-000000000001'),
  'الحارس: ضبط published_at عند النشر');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
update public.announcements set status = 'published' where id = 'a0000000-0000-0000-0000-000000000005';
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000005' and status = 'published'), 1::bigint,
  'مدير النظام: نشر إعلان جامعة ب');

-- ---------------------------------------------------------------------------
-- 2) الطالب أ1: الإعلان الجامعي + إعلان استهدافه فقط
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select count(*) from public.announcements), 2::bigint,
  'طالب أ1: يرى الإعلان الجامعي + إعلان دفعة أ1 فقط');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000001'), 1::bigint,
  'طالب أ1: يرى الإعلان الجامعي');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000003'), 1::bigint,
  'طالب أ1: يرى إعلان استهداف دفعته');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000002'), 0::bigint,
  'طالب أ1: لا يرى إعلان تخصص آخر في جامعته');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000004'), 0::bigint,
  'طالب أ1: لا يرى المسودة');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000005'), 0::bigint,
  'طالب أ1: لا يرى إعلان جامعة ب');
select is((select count(*) from public.announcement_targets), 1::bigint,
  'طالب أ1: يرى صف استهداف إعلانه فقط');

-- ---------------------------------------------------------------------------
-- 3) الطالب أ2: يرى إعلان تخصصه؛ والطالب ب1: إعلان جامعته فقط
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000008","role":"authenticated"}';
select is((select count(*) from public.announcements), 2::bigint,
  'طالب أ2: يرى الإعلان الجامعي + إعلان تخصصه');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000003'), 0::bigint,
  'طالب أ2: لا يرى إعلان دفعة أ1');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000007","role":"authenticated"}';
select is((select count(*) from public.announcements), 1::bigint,
  'طالب ب1: يرى إعلان جامعته فقط');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000001'), 0::bigint,
  'طالب ب1: لا يعبر إلى جامعة أ');

-- ---------------------------------------------------------------------------
-- 4) مدير جامعة أ: يرى المنشور والمسودات في نطاقه، ولا يرى جامعة ب
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*) from public.announcements), 6::bigint,
  'مدير جامعة أ: يرى كل إعلانات جامعته (منشور + مسودة)');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000005'), 0::bigint,
  'مدير جامعة أ: لا يرى إعلان جامعة ب');
select throws_ok(
  $$ insert into public.announcements (university_id, title, body, audience_scope)
     values ('22222222-2222-2222-2222-222222222222', 'خارجي', 'نص', 'university') $$,
  '42501', NULL, 'مدير جامعة أ: منع من إنشاء إعلان في جامعة ب');

-- ---------------------------------------------------------------------------
-- 5) مسؤول كلية أ1: يرى إعلانات كليته/الجامعة المنشورة، ولا يرى مسودة جامعية
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000001'), 1::bigint,
  'مسؤول كلية أ1: يرى الإعلان الجامعي المنشور');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000003'), 1::bigint,
  'مسؤول كلية أ1: يرى إعلان استهداف كليته');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000002'), 0::bigint,
  'مسؤول كلية أ1: لا يرى إعلان استهداف كلية أ2');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000004'), 0::bigint,
  'مسؤول كلية أ1: لا يرى المسودة الجامعية (خارج تغطيته)');
select throws_ok(
  $$ insert into public.announcements (university_id, title, body, audience_scope)
     values ('11111111-1111-1111-1111-111111111111', 'جامعي من كلية', 'نص', 'university') $$,
  '42501', NULL, 'مسؤول كلية أ1: منع من إنشاء إعلان جامعي (لا يغطّي الجامعة)');
-- إعلان موجّه داخل كليته: مسموح + صف استهداف في كليته.
insert into public.announcements (id, university_id, title, body, audience_scope)
  values ('a0000000-0000-0000-0000-0000000000aa', '11111111-1111-1111-1111-111111111111', 'موجّه كليتي', 'نص', 'targeted');
insert into public.announcement_targets (announcement_id, university_id, college_id)
  values ('a0000000-0000-0000-0000-0000000000aa', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333331');
select is((select count(*) from public.announcement_targets where announcement_id = 'a0000000-0000-0000-0000-0000000000aa'), 1::bigint,
  'مسؤول كلية أ1: أضاف إعلاناً موجّهاً وصف استهداف في كليته');
select throws_ok(
  $$ insert into public.announcement_targets (announcement_id, university_id, college_id)
     values ('a0000000-0000-0000-0000-0000000000aa', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333') $$,
  '42501', NULL, 'مسؤول كلية أ1: منع من استهداف كلية أ2');
-- نشر مسودة موجّهة في كليته: مسموح.
update public.announcements set status = 'published' where id = 'a0000000-0000-0000-0000-000000000007';
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000007' and status = 'published'), 1::bigint,
  'مسؤول كلية أ1: نشر مسودة موجّهة في نطاقه');

-- ---------------------------------------------------------------------------
-- 6) المندوب: يقرأ/يدير في نطاق كليته
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000004","role":"authenticated"}';
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000003'), 1::bigint,
  'مندوب أ1: يرى إعلان استهداف كليته');
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000002'), 0::bigint,
  'مندوب أ1: لا يرى إعلان كلية أ2');

-- ---------------------------------------------------------------------------
-- 7) قيد عدم-الفراغ (23514) ومنع الحذف النهائي
-- ---------------------------------------------------------------------------
reset role;
select throws_ok(
  $$ insert into public.announcement_targets (announcement_id, university_id)
     values ('a0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111') $$,
  '23514', NULL, 'قيد: صف استهداف بلا أي بُعد أضيق من الجامعة مرفوض');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
delete from public.announcements where id = 'a0000000-0000-0000-0000-000000000004';
reset role;
select is((select count(*) from public.announcements where id = 'a0000000-0000-0000-0000-000000000004'), 1::bigint,
  'الحذف النهائي للإعلان ممنوع والمسودة باقية');

-- ---------------------------------------------------------------------------
-- 8) حارس النشر: يُعزل بحذف صلاحية announcements.publish من مسؤول الكلية
-- ---------------------------------------------------------------------------
delete from public.role_permissions rp
using public.roles r, public.permissions p
where rp.role_id = r.id and rp.permission_id = p.id
  and r.key = 'college_admin' and p.key = 'announcements.publish';

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ update public.announcements set status = 'published'
     where id = 'a0000000-0000-0000-0000-000000000006' $$,
  '42501', NULL, 'الحارس: النشر بلا صلاحية announcements.publish مرفوض');

reset role;
select * from finish();
rollback;
