-- =============================================================================
-- supabase/tests/05_storage_test.sql
-- اختبارات حماية Supabase Storage:
--   * الحاويات خاصة (private).
--   * صورة الملف الشخصي: صاحبها فقط (قراءة/كتابة).
--   * الملفات الأكاديمية: وفق النطاق (أول مجلد = معرّف الجامعة).
--   * معرفة المسار لا تتجاوز الصلاحيات.
--
-- التشغيل: supabase test db
-- ⚠️ لم يُشغَّل بعد — غير مُتحقَّق منه.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- تجهيز: الحاويات + مستخدمون + نطاق
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', false),
  ('academic-files', 'academic-files', false)
on conflict (id) do nothing;

select is((select public from storage.buckets where id = 'avatars'), false,
  'حاوية avatars خاصة (private)');
select is((select public from storage.buckets where id = 'academic-files'), false,
  'حاوية academic-files خاصة (private)');

insert into public.universities (id, name, code) values
  ('11111111-1111-1111-1111-111111111111', 'جامعة أ', 'T-UA'),
  ('22222222-2222-2222-2222-222222222222', 'جامعة ب', 'T-UB');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مستخدم أ"}',now(),now()),
  ('aaaaaaaa-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@example.test',crypt('p', gen_salt('bf')),now(),'{}','{"full_name":"مستخدم ب"}',now(),now());

-- مدير جامعة أ، ومدير جامعة ب
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000001', r.id, '11111111-1111-1111-1111-111111111111'
from public.roles r where r.key = 'university_admin';
insert into public.role_assignments (profile_id, role_id, university_id)
select 'aaaaaaaa-0000-0000-0000-000000000002', r.id, '22222222-2222-2222-2222-222222222222'
from public.roles r where r.key = 'university_admin';

-- كائنات التخزين (كمالك الجداول)
insert into storage.objects (bucket_id, name, owner) values
  ('avatars',        'aaaaaaaa-0000-0000-0000-000000000001/avatar.png',
   'aaaaaaaa-0000-0000-0000-000000000001'),
  ('academic-files', '11111111-1111-1111-1111-111111111111/lecture-01.pdf', null);

select ok(true, 'جُهّزت كائنات التخزين وبيانات النطاق');

-- ---------------------------------------------------------------------------
-- 1) avatars: صاحب الصورة فقط
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select count(*) from storage.objects
   where bucket_id = 'avatars'
     and name = 'aaaaaaaa-0000-0000-0000-000000000001/avatar.png'),
  1::bigint, 'صاحب الصورة يقرأ صورته');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is(
  (select count(*) from storage.objects
   where bucket_id = 'avatars'
     and name = 'aaaaaaaa-0000-0000-0000-000000000001/avatar.png'),
  0::bigint, 'مستخدم آخر لا يقرأ صورة غيره حتى بمعرفة المسار الدقيق');

select throws_ok(
  $$ insert into storage.objects (bucket_id, name)
     values ('avatars', 'aaaaaaaa-0000-0000-0000-000000000001/stolen.png') $$,
  '42501', NULL, 'مستخدم ب: منع من الكتابة في مجلد مستخدم آخر');

-- ---------------------------------------------------------------------------
-- 2) academic-files: وفق النطاق
-- ---------------------------------------------------------------------------
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select count(*) from storage.objects
   where bucket_id = 'academic-files'
     and name = '11111111-1111-1111-1111-111111111111/lecture-01.pdf'),
  1::bigint, 'مدير جامعة أ يقرأ ملف جامعته');

set local "request.jwt.claims" = '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}';
select is(
  (select count(*) from storage.objects
   where bucket_id = 'academic-files'
     and name = '11111111-1111-1111-1111-111111111111/lecture-01.pdf'),
  0::bigint, 'مدير جامعة ب لا يقرأ ملف جامعة أخرى بمعرفة المسار');

-- ---------------------------------------------------------------------------
-- 3) anon: لا يقرأ أي كائن
-- ---------------------------------------------------------------------------
set local role anon;
set local "request.jwt.claims" = '{"role":"anon"}';
select is((select count(*) from storage.objects where bucket_id = 'avatars'), 0::bigint,
  'anon: لا يقرأ صور الملفات الشخصية');
select is((select count(*) from storage.objects where bucket_id = 'academic-files'), 0::bigint,
  'anon: لا يقرأ الملفات الأكاديمية');

reset role;
select * from finish();
rollback;
