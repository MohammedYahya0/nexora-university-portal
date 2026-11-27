-- =============================================================================
-- supabase/tests/17_notification_event_own_select_test.sql
-- المرحلة الخامسة — الخطوة D: سياسة قراءة أحداث صاحب الحدث (ترحيل 024).
--
-- يغطّي:
--   * محرر بلا audit.read (مدير كلية) يرى event الذي أنشأه فقط ضمن نطاقه.
--   * لا يرى event لمحرر آخر ولا eventاً خارج نطاقه.
--   * مدير الجامعة (audit.read) يرى أحداث نطاقه as before.
--   * مدير النظام يرى الكل؛ الطالب لا يرى شيئاً.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 17
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز (كمالك)
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('d7000000-0000-0000-0000-000000000001', 'جامعة اختبار أ', 'OWN-UA'),
  ('d7000000-0000-0000-0000-000000000002', 'جامعة اختبار ب', 'OWN-UB');
insert into public.colleges (id, university_id, name, code) values
  ('d7000000-0000-0000-0000-000000000003', 'd7000000-0000-0000-0000-000000000001', 'كلية اختبار', 'OWN-CA');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('d7000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p17.ca@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير كلية"}',now(),now()),
  ('d7000000-0000-0000-0000-0000000000a2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p17.ca2@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير كلية آخر"}',now(),now()),
  ('d7000000-0000-0000-0000-0000000000a3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p17.ua@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير جامعة"}',now(),now()),
  ('d7000000-0000-0000-0000-0000000000a4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p17.sys@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير نظام"}',now(),now()),
  ('d7000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p17.st@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب"}',now(),now());

insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'd7000000-0000-0000-0000-0000000000a1', r.id,
       'd7000000-0000-0000-0000-000000000001', 'd7000000-0000-0000-0000-000000000003'
from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id, college_id)
select 'd7000000-0000-0000-0000-0000000000a2', r.id,
       'd7000000-0000-0000-0000-000000000001', 'd7000000-0000-0000-0000-000000000003'
from public.roles r where r.key = 'college_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd7000000-0000-0000-0000-0000000000a3', r.id, 'd7000000-0000-0000-0000-000000000001'
from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd7000000-0000-0000-0000-0000000000a4', r.id, 'd7000000-0000-0000-0000-000000000001'
from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd7000000-0000-0000-0000-0000000000b1', r.id, 'd7000000-0000-0000-0000-000000000001'
from public.roles r where r.key = 'student';

-- e1: صاحبه مدير الكلية الأول داخل نطاقه. e2: لمدير آخر. e3: للاول لكن خارج نطاقه.
insert into public.notification_events (id, idempotency_key, source_type, source_id,
  actor_profile_id, event_kind, source_version, university_id) values
  ('d7000000-0000-0000-0000-0000000000e1','own-e1','announcement','d7000000-0000-0000-0000-0000000000c1','d7000000-0000-0000-0000-0000000000a1','published','v1','d7000000-0000-0000-0000-000000000001'),
  ('d7000000-0000-0000-0000-0000000000e2','own-e2','announcement','d7000000-0000-0000-0000-0000000000c2','d7000000-0000-0000-0000-0000000000a2','published','v1','d7000000-0000-0000-0000-000000000001'),
  ('d7000000-0000-0000-0000-0000000000e3','own-e3','announcement','d7000000-0000-0000-0000-0000000000c3','d7000000-0000-0000-0000-0000000000a1','published','v1','d7000000-0000-0000-0000-000000000002');

select ok(true, 'جُهّزت أحداث اختبار القراءة الذاتية');

-- ---------------------------------------------------------------------------
-- 1) مدير الكلية (بلا audit.read): يرى أحداثه فقط ضمن نطاقه
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d7000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select public.has_permission('audit.read')), false,
  'الشرط: مدير الكلية بلا audit.read');
select is((select public.scope_intersects('d7000000-0000-0000-0000-000000000001', null, null, null, null, null, null)), true,
  'الشرط: نطاقه يتقاطع مع جامعة أ');
select is((select public.scope_intersects('d7000000-0000-0000-0000-000000000002', null, null, null, null, null, null)), false,
  'الشرط: نطاقه لا يتقاطع مع جامعة ب');
select is((select count(*) from public.notification_events), 1::bigint,
  'صاحب الحدث يرى حدثه واحداً');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e1'), 1::bigint,
  'صاحب الحدث يرى e1');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e2'), 0::bigint,
  'صاحب الحدث لا يرى حدث مدير آخر');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e3'), 0::bigint,
  'صاحب الحدث لا يرى حدثه خارج نطاقه');

-- ---------------------------------------------------------------------------
-- 2) المدير الآخر: يرى e2 فقط
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d7000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*) from public.notification_events), 1::bigint,
  'المدير الآخر يرى حدثه واحداً');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e2'), 1::bigint,
  'المدير الآخر يرى e2');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e1'), 0::bigint,
  'المدير الآخر لا يرى e1');

-- ---------------------------------------------------------------------------
-- 3) مدير الجامعة (audit.read): يرى أحداث نطاقه كما كان
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d7000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select is((select count(*) from public.notification_events), 2::bigint,
  'مدير الجامعة يرى eventين في نطاقه');
select is((select count(*) from public.notification_events
  where id = 'd7000000-0000-0000-0000-0000000000e3'), 0::bigint,
  'مدير الجامعة لا يرى جامعة ب');

-- ---------------------------------------------------------------------------
-- 4) مدير النظام يرى الكل، والطالب لا يرى شيئاً
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"d7000000-0000-0000-0000-0000000000a4","role":"authenticated"}';
select is((select count(*) from public.notification_events), 3::bigint,
  'مدير النظام يرى كل الأحداث');
set local "request.jwt.claims" = '{"sub":"d7000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*) from public.notification_events), 0::bigint,
  'الطالب لا يرى أحداثاً (لا audit.read ولا أحداث منشأة)');

reset role;
select * from finish();
rollback;
