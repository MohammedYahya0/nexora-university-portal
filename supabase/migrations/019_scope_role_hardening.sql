-- =============================================================================
-- 019_scope_role_hardening.sql
-- المرحلة الرابعة — المرحلة الفرعية B: تحصين دوال النطاق ضد دور «الطالب».
--
-- المشكلة المكتشفة أثناء المراجعة:
--   التطبيق يميّز مساحة الطالب عبر وجود تكليف بدور `student` في
--   `role_assignments` (انظر src/lib/auth/access.ts). وبما أنّ `scope_covers`
--   و`scope_intersects` كانتا تعدّان **أي** تكليف سارٍ تغطيةً للنطاق، فإنّ تكليف
--   طالب بجامعة (university_id) كان يمنحه قراءة كل محتوى الجامعة — خلافاً لمبدأ
--   العزل (الطالب يقرأ ما يطابق انتسابه فقط).
--
-- الحل:
--   * `scope_covers` و`scope_intersects` تتجاهلان تكليفات دور `student`
--     (تبقى التكليفات الإدارية وأدوار المندوبين فقط). قراءة الطالب تعتمد حصراً
--     على `student_matches_scope`/`offering_matches_student`.
--   * `is_in_university` تبقى كما هي: العضوية بالجامعة تشمل الطلاب (عبر
--     الانتساب)، وهي المستوى المقصود للإعلانات الجامعية والتخزين.
--   * تحسين `course_visible`: يظهر المقرر للطالب أيضاً إن طابق أحدُ طرحاته
--     انتسابَه (لا يقتصر على جدول الربط course_major_levels).
--
-- idempotent: create or replace فقط.
-- =============================================================================

-- ============================ 1) scope_covers (اتجاه الكتابة) ============================
create or replace function public.scope_covers(
  p_university uuid default null,
  p_college    uuid default null,
  p_department uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null,
  p_section    uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.role_assignments ra
    join public.roles r on r.id = ra.role_id
    where ra.profile_id = auth.uid()
      and r.key <> 'student'
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
      and (p_university is null or ra.university_id = p_university)
      and (ra.college_id    is null or ra.college_id    = p_college)
      and (ra.department_id is null or ra.department_id = p_department)
      and (ra.major_id      is null or ra.major_id      = p_major)
      and (ra.level_id      is null or ra.level_id      = p_level)
      and (ra.cohort_id     is null or ra.cohort_id     = p_cohort)
      and (ra.section_id    is null or ra.section_id    = p_section)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id    is null or da.college_id    = p_college)
      and (da.department_id is null or da.department_id = p_department)
      and (da.major_id      is null or da.major_id      = p_major)
      and (da.level_id      is null or da.level_id      = p_level)
      and (da.cohort_id     is null or da.cohort_id     = p_cohort)
      and (da.section_id    is null or da.section_id    = p_section)
  );
$$;
comment on function public.scope_covers(uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'اتجاه الكتابة: هل يغطّي تكليف إداري/مندوب سارٍ المورد؟ (يُستثنى دور الطالب؛ البُعد الفارغ = كل القيم).';

-- ============================ 2) scope_intersects (اتجاه القراءة) ============================
create or replace function public.scope_intersects(
  p_university uuid default null,
  p_college    uuid default null,
  p_department uuid default null,
  p_major      uuid default null,
  p_level      uuid default null,
  p_cohort     uuid default null,
  p_section    uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin() or exists (
    select 1
    from public.role_assignments ra
    join public.roles r on r.id = ra.role_id
    where ra.profile_id = auth.uid()
      and r.key <> 'student'
      and ra.status = 'active'
      and (ra.start_date is null or ra.start_date <= current_date)
      and (ra.end_date is null or ra.end_date >= current_date)
      and (p_university is null or ra.university_id = p_university)
      and (ra.college_id    is null or p_college    is null or ra.college_id    = p_college)
      and (ra.department_id is null or p_department is null or ra.department_id = p_department)
      and (ra.major_id      is null or p_major      is null or ra.major_id      = p_major)
      and (ra.level_id      is null or p_level      is null or ra.level_id      = p_level)
      and (ra.cohort_id     is null or p_cohort     is null or ra.cohort_id     = p_cohort)
      and (ra.section_id    is null or p_section    is null or ra.section_id    = p_section)
  ) or exists (
    select 1
    from public.delegate_assignments da
    where da.profile_id = auth.uid()
      and da.status = 'active'
      and da.start_date <= current_date
      and (da.end_date is null or da.end_date >= current_date)
      and (p_university is null or da.university_id = p_university)
      and (da.college_id    is null or p_college    is null or da.college_id    = p_college)
      and (da.department_id is null or p_department is null or da.department_id = p_department)
      and (da.major_id      is null or p_major      is null or da.major_id      = p_major)
      and (da.level_id      is null or p_level      is null or da.level_id      = p_level)
      and (da.cohort_id     is null or p_cohort     is null or da.cohort_id     = p_cohort)
      and (da.section_id    is null or p_section    is null or da.section_id    = p_section)
  );
$$;
comment on function public.scope_intersects(uuid, uuid, uuid, uuid, uuid, uuid, uuid) is
  'اتجاه القراءة: هل يتقاطع تكليف إداري/مندوب سارٍ مع المورد؟ (يُستثنى دور الطالب؛ البُعد الفارغ يشمل).';

-- ============================ 3) تحسين course_visible ============================
create or replace function public.course_visible(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_system_admin()
    or exists (
      select 1 from public.courses c
      where c.id = p_course
        and public.scope_intersects(c.university_id, c.college_id, null, null, null, null, null)
    )
    or exists (
      select 1
      from public.course_major_levels cml
      join public.courses c on c.id = cml.course_id
      where cml.course_id = p_course
        and public.student_matches_scope(
              c.university_id, c.college_id, null, cml.major_id, cml.level_id, null, null)
    )
    or exists (
      select 1 from public.course_offerings o
      where o.course_id = p_course
        and public.offering_matches_student(o.id)
    );
$$;
comment on function public.course_visible(uuid) is
  'هل يُقرأ المقرر؟ (إداري بنطاقه، أو طالب مرتبط بتخصصه/مستواه أو بطرح يطابق انتسابه).';

-- صلاحيات الدوال لم تتغيّر (ما زالت ممنوحة لـauthenticated فقط من 013/014).
