-- =============================================================================
-- supabase/tests/06_audit_log_test.sql
-- المرحلة الثالثة — المهمة G: اختبارات سجل التدقيق الحقيقي.
--
-- يغطّي:
--   * منح الدوال على مستوى الجدول/الدالة (ACL): anon/public ممنوعان، authenticated فقط.
--   * write_audit_log: يتطلب جلسة مصادَقة، ويمنع التسجيل خارج نطاق المنفّذ،
--     ويأخذ هوية المنفّذ من auth.uid() لا من العميل.
--   * منع الكتابة المباشرة في audit_logs من أدوار التطبيق.
--   * read_audit_logs: تتطلب audit.read، وتُعيد صفوف نطاق المشاهد فقط،
--     ومدير النظام يرى الكل.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 06
-- كل الاختبارات داخل معاملة واحدة تنتهي بـrollback فلا يبقى أثر.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- 0) منح الدوال والجدول (ثابتة لا تتطلب تبديل الدور)
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.write_audit_log(text,text,uuid,jsonb,jsonb,uuid)', 'EXECUTE'),
  'anon: لا يملك تنفيذ write_audit_log');
select ok(
  not has_function_privilege('anon', 'public.read_audit_logs(integer)', 'EXECUTE'),
  'anon: لا يملك تنفيذ read_audit_logs');
select ok(
  has_function_privilege('authenticated', 'public.write_audit_log(text,text,uuid,jsonb,jsonb,uuid)', 'EXECUTE'),
  'authenticated: يملك تنفيذ write_audit_log');
select ok(
  has_function_privilege('authenticated', 'public.read_audit_logs(integer)', 'EXECUTE'),
  'authenticated: يملك تنفيذ read_audit_logs');
select ok(
  not has_table_privilege('authenticated', 'public.audit_logs', 'INSERT'),
  'authenticated: لا يملك INSERT على audit_logs مباشرة');
select ok(
  not has_table_privilege('authenticated', 'public.audit_logs', 'UPDATE'),
  'authenticated: لا يملك UPDATE على audit_logs');
select ok(
  not has_table_privilege('authenticated', 'public.audit_logs', 'DELETE'),
  'authenticated: لا يملك DELETE على audit_logs');
select ok(
  not has_table_privilege('anon', 'public.audit_logs', 'SELECT'),
  'anon: لا يملك SELECT على audit_logs');
select ok(
  has_table_privilege('authenticated', 'public.audit_logs', 'SELECT'),
  'authenticated: يملك SELECT على audit_logs (مقيّد بسياسة RLS)');

-- ---------------------------------------------------------------------------
-- تجهيز: جامعتان ومستخدمون (مدير نظام، مدير جامعة أ/ب، مسؤول كلية أ)
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة أ', 'T-UA'),
  ('22222222-2222-2222-2222-222222222222', 'جامعة ب', 'T-UB');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('bbbbbbbb-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','asys@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مدير النظام"}', now(), now()),
  ('bbbbbbbb-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','auni@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مدير جامعة أ"}', now(), now()),
  ('bbbbbbbb-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','acol@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مسؤول كلية أ"}', now(), now()),
  ('bbbbbbbb-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','buni@example.test', crypt('p', gen_salt('bf')), now(),'{}','{"full_name":"مدير جامعة ب"}', now(), now());

insert into public.role_assignments (profile_id, role_id, university_id)
select 'bbbbbbbb-0000-0000-0000-000000000001', r.id, null
from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'bbbbbbbb-0000-0000-0000-000000000002', r.id, '11111111-1111-1111-1111-111111111111'
from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'bbbbbbbb-0000-0000-0000-000000000003', r.id, '11111111-1111-1111-1111-111111111111'
from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'bbbbbbbb-0000-0000-0000-000000000004', r.id, '22222222-2222-2222-2222-222222222222'
from public.roles r where r.key = 'university_admin';

select ok(true, 'جُهّزت بيانات اختبار سجل التدقيق (جامعتان + 4 مستخدمين)');

-- ---------------------------------------------------------------------------
-- 1) anon: لا يستطيع تسجيل عملية (لا تنفيذ للدالة)
-- ---------------------------------------------------------------------------
set local role anon;
set local "request.jwt.claims" = '{"role":"anon"}';
select throws_ok(
  $$ select public.write_audit_log('create', 'university', '11111111-1111-1111-1111-111111111111', null, null, '11111111-1111-1111-1111-111111111111') $$,
  '42501', NULL, 'anon: منع من تسجيل عملية في سجل التدقيق');

-- ---------------------------------------------------------------------------
-- 2) مدير جامعة أ: يسجّل عملية في نطاقه، والمنفّذ من الجلسة
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"bbbbbbbb-0000-0000-0000-000000000002","role":"authenticated"}';

select lives_ok(
  $$ select public.write_audit_log('update', 'university', '11111111-1111-1111-1111-111111111111',
       '{"status":"active"}'::jsonb, '{"status":"inactive"}'::jsonb,
       '11111111-1111-1111-1111-111111111111') $$,
  'مدير جامعة أ: يسجّل عملية داخل نطاقه');

select is(
  (select actor_profile_id from public.audit_logs
    where university_id = '11111111-1111-1111-1111-111111111111'
    order by occurred_at desc, id desc limit 1),
  'bbbbbbbb-0000-0000-0000-000000000002'::uuid,
  'المنفّذ مأخوذ من auth.uid() لا من العميل');

-- ---------------------------------------------------------------------------
-- 3) مدير جامعة أ: لا يسجّل عملية في جامعة أخرى (منع الحقن الأفقي)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.write_audit_log('update', 'university', '22222222-2222-2222-2222-222222222222', null, null,
       '22222222-2222-2222-2222-222222222222') $$,
  '42501', NULL, 'مدير جامعة أ: منع من تسجيل عملية في جامعة ب');

-- ---------------------------------------------------------------------------
-- 4) منع الكتابة المباشرة في الجدول
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.audit_logs (actor_profile_id, action, entity_type)
     values ('bbbbbbbb-0000-0000-0000-000000000002', 'forged', 'university') $$,
  '42501', NULL, 'مستخدم مصادق: منع من الكتابة المباشرة في audit_logs');
select throws_ok(
  $$ update public.audit_logs set action = 'tampered' where university_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', NULL, 'مستخدم مصادق: منع من تعديل صفوف audit_logs');
select throws_ok(
  $$ delete from public.audit_logs where university_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', NULL, 'مستخدم مصادق: منع من حذف صفوف audit_logs');

-- ---------------------------------------------------------------------------
-- 5) قراءة سجل التدقيق: مدير جامعة أ يرى نطاقه فقط
-- ---------------------------------------------------------------------------
select ok(
  (select count(*) from public.read_audit_logs(50) where university_id = '11111111-1111-1111-1111-111111111111') >= 1,
  'مدير جامعة أ: يقرأ عمليات نطاقه عبر read_audit_logs');
select is(
  (select count(*) from public.read_audit_logs(50) where university_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint, 'مدير جامعة أ: لا يرى عمليات جامعة ب');
select is(
  (select count(*) from public.audit_logs where university_id = '22222222-2222-2222-2222-222222222222'),
  0::bigint, 'مدير جامعة أ: RLS يحجب صفوف جامعة ب حتى بالقراءة المباشرة');

-- ---------------------------------------------------------------------------
-- 6) مسؤول الكلية: لا يملك audit.read → منع من القراءة
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"bbbbbbbb-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok(
  $$ select * from public.read_audit_logs(10) $$,
  '42501', NULL, 'مسؤول كلية (بلا audit.read): منع من قراءة السجل عبر RPC');
select is(
  (select count(*) from public.audit_logs), 0::bigint,
  'مسؤول كلية: RLS يمنعه من القراءة المباشرة');

-- ---------------------------------------------------------------------------
-- 7) مدير جامعة ب: لا يرى عمليات جامعة أ
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"bbbbbbbb-0000-0000-0000-000000000004","role":"authenticated"}';
select is(
  (select count(*) from public.read_audit_logs(50) where university_id = '11111111-1111-1111-1111-111111111111'),
  0::bigint, 'مدير جامعة ب: لا يرى عمليات جامعة أ');

-- ---------------------------------------------------------------------------
-- 8) مدير النظام: يرى عمليات كل الجامعات (بما فيها صفوف بلا جامعة)
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"bbbbbbbb-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(
  (select count(*) from public.read_audit_logs(500) where university_id = '11111111-1111-1111-1111-111111111111') >= 1,
  'مدير النظام: يرى عمليات جامعة أ');
select ok(
  (select count(*) from public.read_audit_logs(500)) >=
  (select count(*) from public.audit_logs),
  'مدير النظام: يرى كل صفوف السجل');

reset role;
select * from finish();
rollback;
