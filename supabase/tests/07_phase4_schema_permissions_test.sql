-- =============================================================================
-- supabase/tests/07_phase4_schema_permissions_test.sql
-- المرحلة الرابعة — المرحلة الفرعية B: بنية الجداول الجديدة + الصلاحيات + ACL.
--
-- يغطّي:
--   * وجود الجداول الجديدة (10) وقيد semesters الإضافي.
--   * تفعيل RLS على كل جدول جديد ووجود سياساته.
--   * الصلاحيات الذرّية الجديدة (14) ومصفوفة الأدوار × الصلاحيات.
--   * ACL الدوال: anon/public ممنوعان، authenticated مسموح (دوال RLS)،
--     ودوال الـtrigger ممنوعة عن الجميع.
--   * ACL الجداول: anon/public بلا امتيازات، authenticated يقرأ.
--
-- التشغيل: node supabase/_manual_apply/run-tests.mjs 07
-- =============================================================================

begin;
select no_plan();

-- ---------------------------------------------------------------------------
-- 1) الجداول الجديدة
-- ---------------------------------------------------------------------------
select has_table('public', 'courses',                 'جدول courses موجود');
select has_table('public', 'course_major_levels',     'جدول course_major_levels موجود');
select has_table('public', 'course_offerings',        'جدول course_offerings موجود');
select has_table('public', 'schedules',               'جدول schedules موجود');
select has_table('public', 'lectures',                'جدول lectures موجود');
select has_table('public', 'announcements',           'جدول announcements موجود');
select has_table('public', 'announcement_targets',    'جدول announcement_targets موجود');
select has_table('public', 'resources',               'جدول resources موجود');
select has_table('public', 'exams',                   'جدول exams موجود');
select has_table('public', 'academic_calendar_events','جدول academic_calendar_events موجود');

select ok(
  exists (select 1 from pg_constraint where conname = 'semesters_id_year_key'),
  'قيد UNIQUE (id, academic_year_id) على semesters موجود');

-- ---------------------------------------------------------------------------
-- 2) تفعيل RLS على الجداول الجديدة
-- ---------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.courses'::regclass),
  'RLS مفعّل على courses');
select ok((select relrowsecurity from pg_class where oid = 'public.course_major_levels'::regclass),
  'RLS مفعّل على course_major_levels');
select ok((select relrowsecurity from pg_class where oid = 'public.course_offerings'::regclass),
  'RLS مفعّل على course_offerings');
select ok((select relrowsecurity from pg_class where oid = 'public.schedules'::regclass),
  'RLS مفعّل على schedules');
select ok((select relrowsecurity from pg_class where oid = 'public.lectures'::regclass),
  'RLS مفعّل على lectures');
select ok((select relrowsecurity from pg_class where oid = 'public.announcements'::regclass),
  'RLS مفعّل على announcements');
select ok((select relrowsecurity from pg_class where oid = 'public.announcement_targets'::regclass),
  'RLS مفعّل على announcement_targets');
select ok((select relrowsecurity from pg_class where oid = 'public.resources'::regclass),
  'RLS مفعّل على resources');
select ok((select relrowsecurity from pg_class where oid = 'public.exams'::regclass),
  'RLS مفعّل على exams');
select ok((select relrowsecurity from pg_class where oid = 'public.academic_calendar_events'::regclass),
  'RLS مفعّل على academic_calendar_events');

-- ---------------------------------------------------------------------------
-- 3) وجود السياسات لكل جدول (select + كتابة وفق الجدول)
-- ---------------------------------------------------------------------------
select ok((select count(*) from pg_policies where schemaname='public' and tablename='courses') = 3,
  'courses: 3 سياسات (select/insert/update)');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='course_major_levels') = 4,
  'course_major_levels: 4 سياسات (بما فيها delete)');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='course_offerings') = 3,
  'course_offerings: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='schedules') = 3,
  'schedules: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='lectures') = 3,
  'lectures: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='announcements') = 3,
  'announcements: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='announcement_targets') = 4,
  'announcement_targets: 4 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='resources') = 3,
  'resources: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='exams') = 3,
  'exams: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='academic_calendar_events') = 3,
  'academic_calendar_events: 3 سياسات');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='courses' and cmd='DELETE') = 0,
  'courses: لا سياسة DELETE (منع الحذف النهائي)');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='announcements' and cmd='DELETE') = 0,
  'announcements: لا سياسة DELETE');
select ok((select count(*) from pg_policies where schemaname='public' and tablename='resources' and cmd='DELETE') = 0,
  'resources: لا سياسة DELETE');

-- ---------------------------------------------------------------------------
-- 4) الصلاحيات الجديدة (14)
-- ---------------------------------------------------------------------------
select is((select count(*) from public.permissions where key in (
  'courses.read','courses.manage','schedules.read','schedules.manage',
  'announcements.read','announcements.manage','announcements.publish',
  'library.read','library.manage','exams.read','exams.manage',
  'calendar.read','calendar.manage','calendar.publish')), 14::bigint,
  'الصلاحيات الجديدة الـ14 موجودة');

select is((
  select count(*) from public.role_permissions rp
  join public.roles r on r.id = rp.role_id
  join public.permissions p on p.id = rp.permission_id
  where r.key = 'student' and p.key in (
    'courses.read','schedules.read','announcements.read',
    'library.read','exams.read','calendar.read')), 6::bigint,
  'الطالب: 6 صلاحيات قراءة جديدة');

select is((
  select count(*) from public.role_permissions rp
  join public.roles r on r.id = rp.role_id
  join public.permissions p on p.id = rp.permission_id
  where r.key = 'delegate' and p.key in (
    'courses.read','courses.manage','schedules.read','schedules.manage',
    'announcements.read','announcements.manage','announcements.publish',
    'library.read','library.manage','exams.read','exams.manage',
    'calendar.read','calendar.manage','calendar.publish')), 14::bigint,
  'المندوب: 14 صلاحية محتوى جديدة');

select is((
  select count(*) from public.role_permissions rp
  join public.roles r on r.id = rp.role_id
  join public.permissions p on p.id = rp.permission_id
  where r.key in ('system_admin','university_admin','college_admin')
    and p.key in (
    'courses.read','courses.manage','schedules.read','schedules.manage',
    'announcements.read','announcements.manage','announcements.publish',
    'library.read','library.manage','exams.read','exams.manage',
    'calendar.read','calendar.manage','calendar.publish')), 42::bigint,
  'الأدوار الإدارية الثلاثة: 42 صف صلاحية (14×3)');

select ok(not exists (
  select 1 from public.role_permissions rp
  join public.roles r on r.id = rp.role_id
  join public.permissions p on p.id = rp.permission_id
  where r.key = 'student' and p.key like '%.manage'),
  'الطالب: لا يملك أي صلاحية manage');

-- ---------------------------------------------------------------------------
-- 5) ACL دوال RLS: anon/public ممنوعان، authenticated مسموح
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.scope_covers(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'anon: لا ينفّذ scope_covers');
select ok(not has_function_privilege('public', 'public.scope_covers(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'public: لا ينفّذ scope_covers');
select ok(has_function_privilege('authenticated', 'public.scope_covers(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'authenticated: ينفّذ scope_covers');
select ok(not has_function_privilege('anon', 'public.scope_intersects(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'anon: لا ينفّذ scope_intersects');
select ok(has_function_privilege('authenticated', 'public.scope_intersects(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'authenticated: ينفّذ scope_intersects');
select ok(not has_function_privilege('anon', 'public.is_in_university(uuid)', 'EXECUTE'), 'anon: لا ينفّذ is_in_university');
select ok(has_function_privilege('authenticated', 'public.is_in_university(uuid)', 'EXECUTE'), 'authenticated: ينفّذ is_in_university');
select ok(not has_function_privilege('anon', 'public.student_matches_scope(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'anon: لا ينفّذ student_matches_scope');
select ok(has_function_privilege('authenticated', 'public.student_matches_scope(uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'authenticated: ينفّذ student_matches_scope');
select ok(not has_function_privilege('anon', 'public.course_visible(uuid)', 'EXECUTE'), 'anon: لا ينفّذ course_visible');
select ok(has_function_privilege('authenticated', 'public.course_visible(uuid)', 'EXECUTE'), 'authenticated: ينفّذ course_visible');
select ok(not has_function_privilege('anon', 'public.course_manageable(uuid)', 'EXECUTE'), 'anon: لا ينفّذ course_manageable');
select ok(has_function_privilege('authenticated', 'public.course_manageable(uuid)', 'EXECUTE'), 'authenticated: ينفّذ course_manageable');
select ok(not has_function_privilege('anon', 'public.offering_in_scope(uuid)', 'EXECUTE'), 'anon: لا ينفّذ offering_in_scope');
select ok(has_function_privilege('authenticated', 'public.offering_in_scope(uuid)', 'EXECUTE'), 'authenticated: ينفّذ offering_in_scope');
select ok(not has_function_privilege('anon', 'public.offering_matches_student(uuid)', 'EXECUTE'), 'anon: لا ينفّذ offering_matches_student');
select ok(has_function_privilege('authenticated', 'public.offering_matches_student(uuid)', 'EXECUTE'), 'authenticated: ينفّذ offering_matches_student');
select ok(not has_function_privilege('anon', 'public.can_view_announcement(uuid)', 'EXECUTE'), 'anon: لا ينفّذ can_view_announcement');
select ok(has_function_privilege('authenticated', 'public.can_view_announcement(uuid)', 'EXECUTE'), 'authenticated: ينفّذ can_view_announcement');
select ok(not has_function_privilege('anon', 'public.announcement_manageable(uuid)', 'EXECUTE'), 'anon: لا ينفّذ announcement_manageable');
select ok(has_function_privilege('authenticated', 'public.announcement_manageable(uuid)', 'EXECUTE'), 'authenticated: ينفّذ announcement_manageable');
select ok(not has_function_privilege('anon', 'public.announcement_target_in_scope(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'anon: لا ينفّذ announcement_target_in_scope');
select ok(has_function_privilege('authenticated', 'public.announcement_target_in_scope(uuid,uuid,uuid,uuid,uuid,uuid,uuid,uuid)', 'EXECUTE'), 'authenticated: ينفّذ announcement_target_in_scope');
select ok(not has_function_privilege('anon', 'public.resource_in_scope(uuid)', 'EXECUTE'), 'anon: لا ينفّذ resource_in_scope');
select ok(has_function_privilege('authenticated', 'public.resource_in_scope(uuid)', 'EXECUTE'), 'authenticated: ينفّذ resource_in_scope');
select ok(not has_function_privilege('anon', 'public.resource_matches_student(uuid)', 'EXECUTE'), 'anon: لا ينفّذ resource_matches_student');
select ok(has_function_privilege('authenticated', 'public.resource_matches_student(uuid)', 'EXECUTE'), 'authenticated: ينفّذ resource_matches_student');
select ok(not has_function_privilege('anon', 'public.can_view_calendar_event(uuid)', 'EXECUTE'), 'anon: لا ينفّذ can_view_calendar_event');
select ok(has_function_privilege('authenticated', 'public.can_view_calendar_event(uuid)', 'EXECUTE'), 'authenticated: ينفّذ can_view_calendar_event');

-- ---------------------------------------------------------------------------
-- 6) دوال الـtrigger ممنوعة عن الجميع
-- ---------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.schedules_conflict_guard()', 'EXECUTE'), 'anon: لا ينفّذ schedules_conflict_guard');
select ok(not has_function_privilege('authenticated', 'public.schedules_conflict_guard()', 'EXECUTE'), 'authenticated: لا ينفّذ schedules_conflict_guard');
select ok(not has_function_privilege('anon', 'public.announcements_guard()', 'EXECUTE'), 'anon: لا ينفّذ announcements_guard');
select ok(not has_function_privilege('authenticated', 'public.announcements_guard()', 'EXECUTE'), 'authenticated: لا ينفّذ announcements_guard');
select ok(not has_function_privilege('anon', 'public.resources_scope_guard()', 'EXECUTE'), 'anon: لا ينفّذ resources_scope_guard');
select ok(not has_function_privilege('authenticated', 'public.resources_scope_guard()', 'EXECUTE'), 'authenticated: لا ينفّذ resources_scope_guard');
select ok(not has_function_privilege('anon', 'public.calendar_publish_guard()', 'EXECUTE'), 'anon: لا ينفّذ calendar_publish_guard');
select ok(not has_function_privilege('authenticated', 'public.calendar_publish_guard()', 'EXECUTE'), 'authenticated: لا ينفّذ calendar_publish_guard');

-- ---------------------------------------------------------------------------
-- 7) ACL الجداول: anon/public ممنوعان، authenticated يقرأ
-- ---------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.courses', 'SELECT'), 'anon: لا يقرأ courses');
select ok(not has_table_privilege('anon', 'public.course_offerings', 'SELECT'), 'anon: لا يقرأ course_offerings');
select ok(not has_table_privilege('anon', 'public.schedules', 'SELECT'), 'anon: لا يقرأ schedules');
select ok(not has_table_privilege('anon', 'public.lectures', 'SELECT'), 'anon: لا يقرأ lectures');
select ok(not has_table_privilege('anon', 'public.announcements', 'SELECT'), 'anon: لا يقرأ announcements');
select ok(not has_table_privilege('anon', 'public.announcement_targets', 'SELECT'), 'anon: لا يقرأ announcement_targets');
select ok(not has_table_privilege('anon', 'public.resources', 'SELECT'), 'anon: لا يقرأ resources');
select ok(not has_table_privilege('anon', 'public.exams', 'SELECT'), 'anon: لا يقرأ exams');
select ok(not has_table_privilege('anon', 'public.academic_calendar_events', 'SELECT'), 'anon: لا يقرأ academic_calendar_events');
select ok(has_table_privilege('authenticated', 'public.courses', 'SELECT'), 'authenticated: يقرأ courses');
select ok(has_table_privilege('authenticated', 'public.course_offerings', 'SELECT'), 'authenticated: يقرأ course_offerings');
select ok(has_table_privilege('authenticated', 'public.schedules', 'SELECT'), 'authenticated: يقرأ schedules');
select ok(has_table_privilege('authenticated', 'public.lectures', 'SELECT'), 'authenticated: يقرأ lectures');
select ok(has_table_privilege('authenticated', 'public.announcements', 'SELECT'), 'authenticated: يقرأ announcements');
select ok(has_table_privilege('authenticated', 'public.announcement_targets', 'SELECT'), 'authenticated: يقرأ announcement_targets');
select ok(has_table_privilege('authenticated', 'public.resources', 'SELECT'), 'authenticated: يقرأ resources');
select ok(has_table_privilege('authenticated', 'public.exams', 'SELECT'), 'authenticated: يقرأ exams');
select ok(has_table_privilege('authenticated', 'public.academic_calendar_events', 'SELECT'), 'authenticated: يقرأ academic_calendar_events');

-- ---------------------------------------------------------------------------
-- 8) قيود سلامة الاستهداف والمسار
-- ---------------------------------------------------------------------------
select ok(exists (select 1 from pg_constraint where conname = 'announcement_targets_not_empty_chk'),
  'قيد announcement_targets_not_empty_chk موجود');
select ok(exists (select 1 from pg_constraint where conname = 'resources_storage_path_university_chk'),
  'قيد resources_storage_path_university_chk موجود');

select * from finish();
rollback;
