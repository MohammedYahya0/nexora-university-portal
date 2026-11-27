-- =============================================================================
-- supabase/tests/16_notifications_rls_test.sql
-- المرحلة الخامسة — الخطوة C: RLS، القناتان، دوال القراءة، ومنع الوصول المباشر.
--
-- يغطّي:
--   * RLS مفعل على الجداول الثمانية.
--   * الطالب يرى مستلميه وإشعاراته فقط (لا أحداث/استهدافات/جامعة أخرى).
--   * مدير الجامعة (audit.read) يرى سجلات نطاقه فقط؛ مسؤول الكلية (بلا audit.read) لا يراها.
--   * مدير النظام يرى الكل.
--   * notification_admin_summary ملخص آمن ومقيّد بالنطاق.
--   * منع الوصول المباشر لـ Outbox/المحاولات؛ منع تنفيذ الدوال الداخلية.
--   * تفضيلات Push واشتراكات الأجهزة خاصة بالمستخدم، ومنح execute مقيد.
--   * القراءة خاصة بكل مستلم (mark_read / mark_all_read / unread_count).
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 16
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز (كمالك)
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('d6000000-0000-0000-0000-000000000001', 'جامعة رls أ', 'R-UA'),
  ('d6000000-0000-0000-0000-000000000002', 'جامعة rls ب', 'R-UB');
insert into public.colleges (id, university_id, name, code) values
  ('d6000000-0000-0000-0000-000000000003', 'd6000000-0000-0000-0000-000000000001', 'كلية أ', 'R-CA'),
  ('d6000000-0000-0000-0000-000000000004', 'd6000000-0000-0000-0000-000000000002', 'كلية ب', 'R-CB');
insert into public.majors (id, college_id, name, code) values
  ('d6000000-0000-0000-0000-000000000005', 'd6000000-0000-0000-0000-000000000003', 'تخصص أ', 'R-MA'),
  ('d6000000-0000-0000-0000-000000000006', 'd6000000-0000-0000-0000-000000000004', 'تخصص ب', 'R-MB');
insert into public.levels (id, major_id, ordinal, name) values
  ('d6000000-0000-0000-0000-000000000007', 'd6000000-0000-0000-0000-000000000005', 1, 'مستوى أ'),
  ('d6000000-0000-0000-0000-000000000008', 'd6000000-0000-0000-0000-000000000006', 1, 'مستوى ب');
insert into public.cohorts (id, level_id, name) values
  ('d6000000-0000-0000-0000-000000000009', 'd6000000-0000-0000-0000-000000000007', 'دفعة أ'),
  ('d6000000-0000-0000-0000-00000000000a', 'd6000000-0000-0000-0000-000000000008', 'دفعة ب');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('d6000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p16.ua@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير جامعة أ"}',now(),now()),
  ('d6000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p16.ca@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مسؤول كلية أ"}',now(),now()),
  ('d6000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p16.sys@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير النظام"}',now(),now()),
  ('d6000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p16.s1@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب أ"}',now(),now()),
  ('d6000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p16.s2@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب ب"}',now(),now());

insert into public.students (id, student_number) values
  ('d6000000-0000-0000-0000-0000000000b1', 'R-1001'),
  ('d6000000-0000-0000-0000-0000000000b2', 'R-1002');
insert into public.student_enrollments (student_id, major_id, level_id, cohort_id) values
  ('d6000000-0000-0000-0000-0000000000b1','d6000000-0000-0000-0000-000000000005','d6000000-0000-0000-0000-000000000007','d6000000-0000-0000-0000-000000000009'),
  ('d6000000-0000-0000-0000-0000000000b2','d6000000-0000-0000-0000-000000000006','d6000000-0000-0000-0000-000000000008','d6000000-0000-0000-0000-00000000000a');

insert into public.role_assignments (profile_id, role_id, university_id)
select 'd6000000-0000-0000-0000-0000000000a1', r.id, 'd6000000-0000-0000-0000-000000000001' from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'd6000000-0000-0000-0000-0000000000a2', r.id, 'd6000000-0000-0000-0000-000000000001', 'd6000000-0000-0000-0000-000000000003' from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd6000000-0000-0000-0000-0000000000a3', r.id, 'd6000000-0000-0000-0000-000000000001' from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd6000000-0000-0000-0000-0000000000b1', r.id, 'd6000000-0000-0000-0000-000000000001' from public.roles r where r.key = 'student';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd6000000-0000-0000-0000-0000000000b2', r.id, 'd6000000-0000-0000-0000-000000000002' from public.roles r where r.key = 'student';

-- أحداث/إشعارات/استهدافات/مستلمون: اثنان في جامعة أ (n1,n3) وواحد في جامعة ب (n2).
insert into public.notification_events (id, idempotency_key, source_type, source_id,
  event_kind, source_version, university_id) values
  ('d6000000-0000-0000-0000-0000000000e1','rls-e1','announcement','d6000000-0000-0000-0000-0000000000c1','published','v1','d6000000-0000-0000-0000-000000000001'),
  ('d6000000-0000-0000-0000-0000000000e2','rls-e2','announcement','d6000000-0000-0000-0000-0000000000c2','published','v1','d6000000-0000-0000-0000-000000000002'),
  ('d6000000-0000-0000-0000-0000000000e3','rls-e3','exam','d6000000-0000-0000-0000-0000000000c3','created','v1','d6000000-0000-0000-0000-000000000001');

insert into public.notifications (id, event_id, university_id, notification_type,
  event_type, title, body, source_type, source_id) values
  ('d6000000-0000-0000-0000-0000000000f1','d6000000-0000-0000-0000-0000000000e1','d6000000-0000-0000-0000-000000000001','announcement','announcement','إشعار أ','نص أ','announcement','d6000000-0000-0000-0000-0000000000c1'),
  ('d6000000-0000-0000-0000-0000000000f2','d6000000-0000-0000-0000-0000000000e2','d6000000-0000-0000-0000-000000000002','announcement','announcement','إشعار ب','نص ب','announcement','d6000000-0000-0000-0000-0000000000c2'),
  ('d6000000-0000-0000-0000-0000000000f3','d6000000-0000-0000-0000-0000000000e3','d6000000-0000-0000-0000-000000000001','exam','exam','اختبار أ','نص الاختبار','exam','d6000000-0000-0000-0000-0000000000c3');

insert into public.notification_targets (id, notification_id, university_id, college_id, major_id, level_id, cohort_id) values
  ('d6000000-0000-0000-0000-0000000001c1','d6000000-0000-0000-0000-0000000000f1','d6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000003','d6000000-0000-0000-0000-000000000005','d6000000-0000-0000-0000-000000000007','d6000000-0000-0000-0000-000000000009'),
  ('d6000000-0000-0000-0000-0000000001c2','d6000000-0000-0000-0000-0000000000f2','d6000000-0000-0000-0000-000000000002','d6000000-0000-0000-0000-000000000004','d6000000-0000-0000-0000-000000000006','d6000000-0000-0000-0000-000000000008','d6000000-0000-0000-0000-00000000000a'),
  ('d6000000-0000-0000-0000-0000000001c3','d6000000-0000-0000-0000-0000000000f3','d6000000-0000-0000-0000-000000000001','d6000000-0000-0000-0000-000000000003','d6000000-0000-0000-0000-000000000005','d6000000-0000-0000-0000-000000000007','d6000000-0000-0000-0000-000000000009');

insert into public.notification_recipients (id, notification_id, user_id) values
  ('d6000000-0000-0000-0000-0000000002d1','d6000000-0000-0000-0000-0000000000f1','d6000000-0000-0000-0000-0000000000b1'),
  ('d6000000-0000-0000-0000-0000000002d2','d6000000-0000-0000-0000-0000000000f2','d6000000-0000-0000-0000-0000000000b2'),
  ('d6000000-0000-0000-0000-0000000002d3','d6000000-0000-0000-0000-0000000000f3','d6000000-0000-0000-0000-0000000000b1');

select ok(true, 'جُهّزت بيانات RLS للإشعارات');

-- ---------------------------------------------------------------------------
-- 1) RLS مفعل على الجداول الثمانية
-- ---------------------------------------------------------------------------
select is((
  select count(*) from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
    and c.relname in (
      'notification_events','notifications','notification_targets',
      'notification_recipients','notification_preferences','push_subscriptions',
      'notification_outbox','notification_delivery_attempts')), 8::bigint,
  'RLS مفعل على الجداول الثمانية');

-- ---------------------------------------------------------------------------
-- 2) الطالب أ (S1): مستلموه وإشعاراته فقط
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*) from public.notification_recipients), 2::bigint,
  'S1: يرى مستلميه فقط');
select is((select count(*) from public.notifications), 2::bigint,
  'S1: يرى إشعاريه فقط');
select is((select count(*) from public.notifications
  where id = 'd6000000-0000-0000-0000-0000000000f2'), 0::bigint,
  'S1: لا يرى إشعار جامعة ب');
select is((select count(*) from public.notification_events), 0::bigint,
  'S1: لا يرى سجل الأحداث (audit.read مطلوب)');
select is((select count(*) from public.notification_targets), 0::bigint,
  'S1: لا يرى لقطات الاستهداف');
select is((select public.notification_is_recipient('d6000000-0000-0000-0000-0000000000f1')), true,
  'S1: دالة هوية المستلم — إشعاره');
select is((select public.notification_is_recipient('d6000000-0000-0000-0000-0000000000f2')), false,
  'S1: دالة هوية المستلم — إشعار غيره');
select throws_ok(
  $$ select * from public.notification_outbox $$,
  '42501', NULL, 'S1: منع الوصول المباشر لطابور Push');
select throws_ok(
  $$ select * from public.notification_delivery_attempts $$,
  '42501', NULL, 'S1: منع الوصول المباشر لسجل المحاولات');
select throws_ok(
  $$ select * from public.notification_event_targets('d6000000-0000-0000-0000-0000000000e1') $$,
  '42501', NULL, 'S1: منع تنفيذ دالة حل الجمهور الداخلية');

-- ---------------------------------------------------------------------------
-- 3) الطالب ب (S2): معزول عن جامعة أ
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is((select count(*) from public.notification_recipients), 1::bigint,
  'S2: يرى مستلمه فقط');
select is((select count(*) from public.notifications
  where id = 'd6000000-0000-0000-0000-0000000000f2'), 1::bigint,
  'S2: يرى إشعاره');
select is((select count(*) from public.notifications
  where id = 'd6000000-0000-0000-0000-0000000000f1'), 0::bigint,
  'S2: لا يعبر إلى إشعار جامعة أ');

-- ---------------------------------------------------------------------------
-- 4) مسؤول كلية أ (بلا audit.read): لا سجلات إدارية
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*) from public.notification_events), 0::bigint,
  'مسؤول الكلية: لا audit.read ⇒ لا أحداث');
select is((select count(*) from public.notifications), 0::bigint,
  'مسؤول الكلية: لا إشعارات');
select is((select count(*) from public.notification_targets), 0::bigint,
  'مسؤول الكلية: لا استهدافات');
select is((select notifications_count from public.notification_admin_summary()), 0::bigint,
  'ملخص الإداري: مسؤول الكلية يُعيد صفراً');

-- ---------------------------------------------------------------------------
-- 5) مدير جامعة أ (audit.read داخل النطاق)
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*) from public.notification_events), 2::bigint,
  'مدير جامعة أ: حدثان في نطاقه');
select is((select count(*) from public.notifications), 2::bigint,
  'مدير جامعة أ: إشعاران في نطاقه');
select is((select count(*) from public.notification_targets), 2::bigint,
  'مدير جامعة أ: لقتا استهداف في نطاقه');
select is((select count(*) from public.notifications
  where id = 'd6000000-0000-0000-0000-0000000000f2'), 0::bigint,
  'مدير جامعة أ: لا يرى إشعار جامعة ب');
select is((select notifications_count from public.notification_admin_summary()), 2::bigint,
  'ملخص الإداري: مدير الجامعة يرى إشعارات نطاقه فقط');
select is((select unread_count from public.notification_admin_summary()), 2::bigint,
  'ملخص الإداري: عدد غير المقروء داخل النطاق');

-- ---------------------------------------------------------------------------
-- 6) مدير النظام: يرى الكل
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select is((select count(*) from public.notification_events), 3::bigint,
  'مدير النظام: كل الأحداث');
select is((select count(*) from public.notifications), 3::bigint,
  'مدير النظام: كل الإشعارات');
select is((select count(*) from public.notification_targets), 3::bigint,
  'مدير النظام: كل الاستهدافات');
select is((select notifications_count from public.notification_admin_summary()), 3::bigint,
  'ملخص الإداري: مدير النظام يرى الكل');

-- ---------------------------------------------------------------------------
-- 7) القراءة خاصة بكل مستلم
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
do $proc$ begin perform public.notification_mark_read('d6000000-0000-0000-0000-0000000002d1'); end $proc$;
reset role;
select is((select read_at is null from public.notification_recipients
  where id = 'd6000000-0000-0000-0000-0000000002d1'), true,
  'S2 لا يستطيع تعليم إشعار S1 مقروءاً');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
do $proc$ begin perform public.notification_mark_read('d6000000-0000-0000-0000-0000000002d1'); end $proc$;
select is((select public.notification_unread_count()), 1::bigint,
  'S1: تعليم إشعار واحد مقروءًا ⇒ غير المقروء = 1');
do $proc$ declare v integer; begin
  v := public.notification_mark_all_read();
end $proc$;
select is((select public.notification_unread_count()), 0::bigint,
  'S1: تعليم الكل مقروءًا ⇒ غير المقروء = 0');

-- ---------------------------------------------------------------------------
-- 8) التفضيلات واشتراكات الأجهزة خاصة بالمستخدم
-- ---------------------------------------------------------------------------
insert into public.notification_preferences (user_id, notification_type, in_app_enabled, push_enabled)
values ('d6000000-0000-0000-0000-0000000000b1', 'announcement', true, true);
select is((select count(*) from public.notification_preferences), 1::bigint,
  'S1: أنشأ تفضيله الخاص');
select throws_ok(
  $$ insert into public.notification_preferences (user_id, notification_type, push_enabled)
     values ('d6000000-0000-0000-0000-0000000000b2', 'exam', true) $$,
  '42501', NULL, 'S1: منع إنشاء تفضيل لمستخدم آخر');
select is((select count(*) from public.notification_preferences
  where user_id = 'd6000000-0000-0000-0000-0000000000b2'), 0::bigint,
  'S1: لا يرى تفضيلات S2');

insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
values ('d6000000-0000-0000-0000-0000000000b1',
        'https://push.example.test/sub1', 'p256dh-value', 'auth-value');
select is((select count(*) from public.push_subscriptions), 1::bigint,
  'S1: أضاف اشتراك جهازه');
select throws_ok(
  $$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
     values ('d6000000-0000-0000-0000-0000000000b2',
             'https://push.example.test/sub2', 'p256dh-value', 'auth-value') $$,
  '42501', NULL, 'S1: منع إضافة اشتراك لمستخدم آخر');
set local "request.jwt.claims" = '{"sub":"d6000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is((select count(*) from public.push_subscriptions), 0::bigint,
  'S2: لا يرى اشتراك S1 (مفاتيح الاشتراك أسرار)');

-- ---------------------------------------------------------------------------
-- 9) منح execute مقيد: anon لا ينفّذ دوال الإشعارات
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok(
  $$ select public.notification_unread_count() $$,
  '42501', NULL, 'anon: منع تنفيذ notification_unread_count');
select throws_ok(
  $$ select public.notification_admin_summary() $$,
  '42501', NULL, 'anon: منع تنفيذ notification_admin_summary');
reset role;

select * from finish();
rollback;
