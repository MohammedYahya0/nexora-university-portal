-- =============================================================================
-- supabase/tests/15_notifications_schema_test.sql
-- المرحلة الخامسة — الخطوة C: مخطط الإشعارات، القيود، Triggers الأحداث، idempotency.
--
-- يغطّي:
--   * وجود الجداول الثمانية.
--   * قيود التفرد/التحقق (مفتاح الحدث، مسار الإجراء، المستلم، Outbox، المحاولات).
--   * دورة حياة الحدث: مسودة بلا حدث، نشر → حدث، تعديل غير جوهري بلا حدث،
--     تعديل جوهري → حدث تحديث، أرشفة بلا حدث، وفرع resource (created/Updated).
--   * معالجة حدث واحد: تحقق الصلاحية/النطاق، حل الجمهور، تفضيلات افتراضية،
--     وإعادة المعالجة لا تُنشئ تكراراً (idempotency).
--   * القناتان مستقلتان: in_app مفعّل و Push معطّل افتراضياً.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 15
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- التجهيز (كمالك: RLS مُتجاوز)
-- ---------------------------------------------------------------------------
insert into public.universities (id, name, code) values
  ('d5000000-0000-0000-0000-000000000001', 'جامعة إشعارات أ', 'N-UA');
insert into public.colleges (id, university_id, name, code) values
  ('d5000000-0000-0000-0000-000000000002', 'd5000000-0000-0000-0000-000000000001', 'كلية إشعارات', 'N-CA');
insert into public.majors (id, college_id, name, code) values
  ('d5000000-0000-0000-0000-000000000003', 'd5000000-0000-0000-0000-000000000002', 'تخصص إشعارات', 'N-MA');
insert into public.levels (id, major_id, ordinal, name) values
  ('d5000000-0000-0000-0000-000000000004', 'd5000000-0000-0000-0000-000000000003', 1, 'مستوى 1');
insert into public.cohorts (id, level_id, name) values
  ('d5000000-0000-0000-0000-000000000005', 'd5000000-0000-0000-0000-000000000004', 'دفعة 1');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('d5000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p15.admin@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مدير النظام"}',now(),now()),
  ('d5000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','p15.stu@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"طالب إشعارات"}',now(),now());

insert into public.students (id, student_number) values
  ('d5000000-0000-0000-0000-0000000000b1', 'N-1001');
insert into public.student_enrollments (student_id, major_id, level_id, cohort_id) values
  ('d5000000-0000-0000-0000-0000000000b1','d5000000-0000-0000-0000-000000000003','d5000000-0000-0000-0000-000000000004','d5000000-0000-0000-0000-000000000005');

insert into public.role_assignments (profile_id, role_id, university_id)
select 'd5000000-0000-0000-0000-0000000000a1', r.id, 'd5000000-0000-0000-0000-000000000001'
from public.roles r where r.key = 'system_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'd5000000-0000-0000-0000-0000000000b1', r.id, 'd5000000-0000-0000-0000-000000000001'
from public.roles r where r.key = 'student';

-- إعلانان: AN1 لدورة الحدث، AN2 للمعالجة. كلاهما يبدأ مسودة.
insert into public.announcements (id, university_id, title, body, status, audience_scope) values
  ('d5000000-0000-0000-0000-0000000000c1','d5000000-0000-0000-0000-000000000001','إعلان دورة','نص الدورة','draft','targeted'),
  ('d5000000-0000-0000-0000-0000000000c2','d5000000-0000-0000-0000-000000000001','إعلان المعالجة','نص المعالجة','draft','targeted');
insert into public.announcement_targets (announcement_id, university_id, college_id, major_id, level_id, cohort_id) values
  ('d5000000-0000-0000-0000-0000000000c1','d5000000-0000-0000-0000-000000000001','d5000000-0000-0000-0000-000000000002','d5000000-0000-0000-0000-000000000003','d5000000-0000-0000-0000-000000000004','d5000000-0000-0000-0000-000000000005'),
  ('d5000000-0000-0000-0000-0000000000c2','d5000000-0000-0000-0000-000000000001','d5000000-0000-0000-0000-000000000002','d5000000-0000-0000-0000-000000000003','d5000000-0000-0000-0000-000000000004','d5000000-0000-0000-0000-000000000005');

-- صفوف ثابتة لاختبارات القيود.
insert into public.notification_events (id, idempotency_key, source_type, source_id,
  event_kind, source_version, university_id, status) values
  ('d5000000-0000-0000-0000-0000000000e1','fixed-key','announcement',
   'd5000000-0000-0000-0000-0000000000ee','published','v1',
   'd5000000-0000-0000-0000-000000000001','pending');
insert into public.notifications (id, event_id, university_id, notification_type,
  event_type, title, body, action_path, source_type, source_id) values
  ('d5000000-0000-0000-0000-0000000000f1','d5000000-0000-0000-0000-0000000000e1',
   'd5000000-0000-0000-0000-000000000001','announcement','announcement',
   'إشعار ثابت','نص ثابت','/student/announcements','announcement',
   'd5000000-0000-0000-0000-0000000000c1');
insert into public.notification_recipients (id, notification_id, user_id) values
  ('d5000000-0000-0000-0000-0000000000a2','d5000000-0000-0000-0000-0000000000f1',
   'd5000000-0000-0000-0000-0000000000b1');
insert into public.notification_outbox (id, recipient_id, channel) values
  ('d5000000-0000-0000-0000-0000000000a3','d5000000-0000-0000-0000-0000000000a2','push');
insert into public.notification_delivery_attempts (outbox_id, attempt_no, outcome) values
  ('d5000000-0000-0000-0000-0000000000a3', 1, 'sent');

select ok(true, 'جُهّزت بنية الإشعارات والبيانات الأساسية');

-- ---------------------------------------------------------------------------
-- 1) وجود الجداول الثمانية
-- ---------------------------------------------------------------------------
select is((
  select count(*) from information_schema.tables
  where table_schema = 'public' and table_name in (
    'notification_events','notifications','notification_targets',
    'notification_recipients','notification_preferences','push_subscriptions',
    'notification_outbox','notification_delivery_attempts')), 8::bigint,
  'الخطوة C: الجداول الثمانية موجودة');

-- ---------------------------------------------------------------------------
-- 2) القيود
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.notification_events (idempotency_key, source_type, source_id,
       event_kind, source_version, university_id)
     values ('fixed-key','announcement','d5000000-0000-0000-0000-0000000000c1',
             'published','v2','d5000000-0000-0000-0000-000000000001') $$,
  '23505', NULL, 'قيد: تكرار مفتاح idempotency مرفوض');

select throws_ok(
  $$ insert into public.notifications (event_id, university_id, notification_type,
       event_type, title, body, action_path, source_type, source_id)
     values ('d5000000-0000-0000-0000-0000000000e1',
             'd5000000-0000-0000-0000-000000000001','announcement','announcement',
             'عنوان','نص','https://outside.example/path','announcement',
             'd5000000-0000-0000-0000-0000000000c1') $$,
  '23514', NULL, 'قيد: مسار إجراء خارجي مرفوض (يسمح بمسارات داخلية فقط)');

select throws_ok(
  $$ insert into public.notification_recipients (notification_id, user_id)
     values ('d5000000-0000-0000-0000-0000000000f1',
             'd5000000-0000-0000-0000-0000000000b1') $$,
  '23505', NULL, 'قيد: مستلم مكرر لنفس الإشعار مرفوض');

select throws_ok(
  $$ insert into public.notification_outbox (recipient_id, channel)
     values ('d5000000-0000-0000-0000-0000000000a2','push') $$,
  '23505', NULL, 'قيد: مهمة Push مكررة لنفس المستلم مرفوضة');

select throws_ok(
  $$ insert into public.notification_delivery_attempts (outbox_id, attempt_no, outcome)
     values ('d5000000-0000-0000-0000-0000000000a3',1,'failed_transient') $$,
  '23505', NULL, 'قيد: رقم محاولة مكرر لنفس المهمة مرفوض');

-- ---------------------------------------------------------------------------
-- 3) دورة حدث الإعلان (AN1)
-- ---------------------------------------------------------------------------
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c1'), 0::bigint,
  'المسودة: لا يُنشأ حدث');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d5000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
update public.announcements set status = 'published'
  where id = 'd5000000-0000-0000-0000-0000000000c1';
reset role;

select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c1'
    and event_kind = 'published'), 1::bigint,
  'النشر: حدث published واحد');

-- تعديل غير جوهري (audience_scope ليس من الحقول الجوهرية) → بلا حدث جديد.
update public.announcements set audience_scope = 'university'
  where id = 'd5000000-0000-0000-0000-0000000000c1';
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c1'), 1::bigint,
  'تعديل غير جوهري: لا حدث جديد');

-- تعديل جوهري (العنوان) → حدث materially_updated.
update public.announcements set title = 'إعلان دورة — معدّل'
  where id = 'd5000000-0000-0000-0000-0000000000c1';
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c1'
    and event_kind = 'materially_updated'), 1::bigint,
  'تعديل جوهري: حدث materially_updated واحد');

-- الأرشفة → بلا حدث.
update public.announcements set status = 'archived'
  where id = 'd5000000-0000-0000-0000-0000000000c1';
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c1'), 2::bigint,
  'الأرشفة: لا يُنشأ حدث');

-- ---------------------------------------------------------------------------
-- 4) فرع resource: created / materially_updated / archived
-- ---------------------------------------------------------------------------
insert into public.resources (id, university_id, title, storage_path) values
  ('d5000000-0000-0000-0000-0000000000d1','d5000000-0000-0000-0000-000000000001','مورد إشعارات','d5000000-0000-0000-0000-000000000001/notifications-test-file');
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000d1'
    and source_type = 'resource' and event_kind = 'created'), 1::bigint,
  'مورد جديد: حدث created مع جامعة مُشتقة من صف المصدر');

update public.resources set title = 'مورد إشعارات — معدّل'
  where id = 'd5000000-0000-0000-0000-0000000000d1';
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000d1'
    and event_kind = 'materially_updated'), 1::bigint,
  'تعديل عنوان المورد: حدث materially_updated');

update public.resources set status = 'archived'
  where id = 'd5000000-0000-0000-0000-0000000000d1';
select is((
  select count(*) from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000d1'), 2::bigint,
  'أرشفة المورد: لا حدث جديد');

-- ---------------------------------------------------------------------------
-- 5) معالجة حدث AN2 (الصلاحية/النطاق + الجمهور + idempotency + القناتان)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"d5000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
update public.announcements set status = 'published'
  where id = 'd5000000-0000-0000-0000-0000000000c2';
reset role;

-- نفّذ المعالجة داخل do لأن معرّف الحدث يُقرأ ديناميكياً.
do $proc$
declare v_event uuid;
begin
  select id into v_event
  from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c2'
    and event_kind = 'published'
  order by created_at desc limit 1;
  perform public.notification_create_from_event(v_event);
end $proc$;

select is((
  select count(*) from public.notifications
  where source_id = 'd5000000-0000-0000-0000-0000000000c2'), 1::bigint,
  'المعالجة: إشعار واحد للحدث');
select is((
  select count(*) from public.notification_recipients r
  join public.notifications n on n.id = r.notification_id
  where n.source_id = 'd5000000-0000-0000-0000-0000000000c2'
    and r.user_id = 'd5000000-0000-0000-0000-0000000000b1'), 1::bigint,
  'المعالجة: المستلم النشط المطابق للاستهداف');
select is((
  select count(*) from public.notification_targets t
  join public.notifications n on n.id = t.notification_id
  where n.source_id = 'd5000000-0000-0000-0000-0000000000c2'), 1::bigint,
  'المعالجة: لقطة استهداف واحدة');
select is((
  select count(*) from public.notification_outbox o
  where o.recipient_id not in ('d5000000-0000-0000-0000-0000000000a2')), 0::bigint,
  'القناتان مستقلتان: التفضيل الافتراضي Push معطّل ⇒ لا مهمة Outbox جديدة');
select is((
  select count(*) from public.notification_recipients r
  join public.notifications n on n.id = r.notification_id
  where n.source_id = 'd5000000-0000-0000-0000-0000000000c2'
    and r.in_app_visible), 1::bigint,
  'القناتان مستقلتان: التفضيل الافتراضي in_app مفعّل ⇒ ظاهر في المنصة');

-- إعادة المعالجة: لا تكرار.
do $proc$
declare v_event uuid;
begin
  select id into v_event
  from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c2'
    and event_kind = 'published'
  order by created_at desc limit 1;
  perform public.notification_create_from_event(v_event);
end $proc$;

select is((
  select count(*) from public.notifications
  where source_id = 'd5000000-0000-0000-0000-0000000000c2'), 1::bigint,
  'idempotency: إعادة المعالجة لا تُنشئ إشعاراً ثانياً');
select is((
  select count(*) from public.notification_recipients r
  join public.notifications n on n.id = r.notification_id
  where n.source_id = 'd5000000-0000-0000-0000-0000000000c2'), 1::bigint,
  'idempotency: إعادة المعالجة لا تُنشئ مستلماً ثانياً');
select is((
  select status from public.notification_events
  where source_id = 'd5000000-0000-0000-0000-0000000000c2'
    and event_kind = 'published' order by created_at desc limit 1), 'processed'::text,
  'حالة الحدث: processed بعد المعالجة');

reset role;
select * from finish();
rollback;
