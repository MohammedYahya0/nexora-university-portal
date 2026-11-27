-- =============================================================================
-- supabase/tests/02_auth_and_profile_test.sql
-- اختبارات المصادقة والملف الشخصي:
--   * إنشاء profile تلقائياً عند إنشاء مستخدم في auth.users.
--   * رفض profile بمعرّف مستخدم غير موجود.
--   * قيود CHECK على حالة الحساب.
--   * منع تغيير الحالة من غير المخوّلين (Trigger guard_profile_status).
--
-- التشغيل: supabase test db
-- ⚠️ لم يُشغَّل بعد — غير مُتحقَّق منه.
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- 1) إنشاء مستخدم → يُنشأ profile تلقائياً (Trigger handle_new_user)
-- ---------------------------------------------------------------------------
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

select is(
  (select count(*) from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  1::bigint,
  'أُنشئ profile تلقائياً عند إنشاء مستخدم');

select is(
  (select full_name from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'طالب اختبار أ',
  'اسم الملف الشخصي مأخوذ من ميتاداتا المستخدم');

-- ---------------------------------------------------------------------------
-- 2) رفض profile بمعرّف auth user غير موجود
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.profiles (id, full_name)
     values ('bbbbbbbb-0000-0000-0000-000000000099', 'مستخدم غير موجود') $$,
  '23503', NULL, 'FK: رفض profile بمعرّف مستخدم غير موجود');

-- ---------------------------------------------------------------------------
-- 3) قيود CHECK على حالة الحساب
-- ---------------------------------------------------------------------------
-- نُعطّل حارس الحالة مؤقتاً (BEFORE UPDATE) لعزل قيد CHECK واختباره مباشرة،
-- لأن الحارس يرفض أي تغيير حالة من غير المخوّلين قبل بلوغ القيد.
-- التغيير داخل المعاملة (rollback) فلا يبقى أثر.
alter table public.profiles disable trigger trg_guard_profile_status;
select throws_ok(
  $$ update public.profiles set status = 'not_a_status'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '23514', NULL, 'CHECK: رفض حالة حساب غير معروفة');
alter table public.profiles enable trigger trg_guard_profile_status;

-- ---------------------------------------------------------------------------
-- 4) منع تغيير الحالة من مستخدم غير مخوّل (Trigger guard_profile_status)
-- ---------------------------------------------------------------------------
set local role authenticated;
set local "request.jwt.claims" =
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000001","role":"authenticated"}';

select throws_ok(
  $$ update public.profiles set status = 'suspended'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  '42501', NULL, 'منع المستخدم غير المخوّل من تغيير حالة حسابه');

-- تحديث الاسم مسموح لصاحب الملف.
select lives_ok(
  $$ update public.profiles set full_name = 'طالب اختبار أ (محدَّث)'
     where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'يسمح لصاحب الملف بتحديث اسمه');

reset role;

select is(
  (select status from public.profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'active',
  'بقيت حالة الحساب دون تغيير بعد محاولة التصعيد');

select * from finish();
rollback;
