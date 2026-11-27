-- =============================================================================
-- 023_notifications.sql
-- المرحلة الخامسة — الخطوة C: نظام الإشعارات (إضافة فقط).
--
--   notification_events              سجل أحداث خام (Trigger يُدرج هنا فقط، بلا HTTP)
--   notifications                    تعريف الإشعار (إشعار واحد لكل حدث)
--   notification_targets             لقطة الجمهور المستهدف
--   notification_recipients          المستلم + حالة القراءة الخاصة به
--   notification_preferences         تفضيلات كل مستخدم لكل نوع (قناتان مستقلتان)
--   push_subscriptions               أجهزة المستخدم (معرّف من الجلسة لا من العميل)
--   notification_outbox              مهمة Push واحدة لكل مستلم
--   notification_delivery_attempts   سجل المحاولات (append-only)
--
-- المبادئ الحاكمة:
-- - لا حذف ولا تعديل لترحيل سابق؛ لا تغيير مصادقة/أدوار/انتساب؛ لا صلاحيات جديدة.
-- - كل Trigger يكتب صف event فقط ولا يُجري أي اتصال خارجي أو إرسال Push.
-- - Idempotency مفروضة بقيود فريدة في قاعدة البيانات، لا في الواجهة.
-- - الدوال الحساسة SECURITY DEFINER + search_path ثابت + منح مقيد لـauthenticated.
-- - الرصد الافتراضي محافظ: إشعار داخلي مفعّل، Push معطّل حتى يوافق المستخدم.
-- - idempotent: إعادة تشغيل الترحيل لا تُنشئ تكراراً ولا تُغيّر النتيجة.
-- =============================================================================

-- ============================ 1) الجداول ============================
create table if not exists public.notification_events (
  id               uuid primary key default gen_random_uuid(),
  idempotency_key  text not null,
  source_type      text not null,
  source_id        uuid not null,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  event_kind       text not null,
  source_version   text not null,
  university_id    uuid not null references public.universities (id) on delete restrict,
  metadata         jsonb not null default '{}'::jsonb,
  status           text not null default 'pending',
  processed_at     timestamptz,
  created_at       timestamptz not null default now(),

  constraint notification_events_key_unique unique (idempotency_key),
  constraint notification_events_key_len check (char_length(idempotency_key) between 1 and 240),
  constraint notification_events_source_chk check (source_type in (
    'announcement','calendar_event','exam','schedule','lecture','resource')),
  constraint notification_events_kind_chk check (event_kind in (
    'published','created','materially_updated')),
  constraint notification_events_status_chk check (status in ('pending','processed','skipped')),
  constraint notification_events_version_len check (char_length(source_version) between 1 and 120)
);
comment on table public.notification_events is
  'سجل حدث خام من مصادر المحتوى. يُكتب من Trigger فقط؛ لا اتصال HTTP من قاعدة البيانات.';

create table if not exists public.notifications (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null unique references public.notification_events (id) on delete restrict,
  university_id    uuid not null references public.universities (id) on delete restrict,
  notification_type text not null,
  event_type       text not null,
  title            text not null,
  body             text not null,
  action_path      text,
  source_type      text not null,
  source_id        uuid not null,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),

  constraint notifications_type_chk check (notification_type in (
    'announcement','schedule','lecture_resource','exam','administrative')),
  constraint notifications_title_len check (char_length(title) between 2 and 200),
  constraint notifications_body_len check (char_length(body) between 1 and 1000),
  -- مسار داخلي فقط: يبدأ بـ/ ولا يحتوي مخطّطاً أو نطاقاً خارجياً.
  constraint notifications_action_path_chk check (
    action_path is null or (
      action_path like '/%'
      and action_path not like '//%'
      and position('://' in action_path) = 0
      and char_length(action_path) <= 300
    )
  )
);
comment on table public.notifications is
  'تعريف الإشعار: محتوى غير حساس + رابط داخلي آمن. مصدر الحقيقة لمركز الإشعارات.';

create table if not exists public.notification_targets (
  id             uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  university_id  uuid not null,
  college_id     uuid,
  department_id  uuid,
  major_id       uuid,
  level_id       uuid,
  cohort_id      uuid,
  section_id     uuid,
  target_user_id uuid references public.profiles (id) on delete restrict,
  created_at     timestamptz not null default now(),

  constraint notification_targets_university_fk
    foreign key (university_id) references public.universities (id) on delete restrict,
  constraint notification_targets_college_scope_fk
    foreign key (college_id, university_id) references public.colleges (id, university_id) on delete restrict,
  constraint notification_targets_department_scope_fk
    foreign key (department_id, college_id) references public.departments (id, college_id) on delete restrict,
  constraint notification_targets_major_scope_fk
    foreign key (major_id, college_id) references public.majors (id, college_id) on delete restrict,
  constraint notification_targets_level_scope_fk
    foreign key (level_id, major_id) references public.levels (id, major_id) on delete restrict,
  constraint notification_targets_cohort_scope_fk
    foreign key (cohort_id, level_id) references public.cohorts (id, level_id) on delete restrict,
  constraint notification_targets_section_scope_fk
    foreign key (section_id, cohort_id) references public.sections (id, cohort_id) on delete restrict,
  constraint notification_targets_chain_chk check (
    (department_id is null or college_id is not null) and
    (major_id      is null or college_id is not null) and
    (level_id      is null or major_id   is not null) and
    (cohort_id     is null or level_id   is not null) and
    (section_id    is null or cohort_id  is not null)
  )
);
comment on table public.notification_targets is
  'لقطة جمهور الإشعار وقت الحدث. للإعلانات تُنسخ من announcement_targets حرفياً؛ كل الأبعاد فارغة = جمهور الجامعة كاملة.';

create table if not exists public.notification_recipients (
  id             uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id        uuid not null references public.profiles (id) on delete cascade,
  created_at     timestamptz not null default now(),
  read_at        timestamptz,
  archived_at    timestamptz,
  in_app_visible boolean not null default true,

  constraint notification_recipients_unique unique (notification_id, user_id)
);
comment on table public.notification_recipients is
  'مستلم الإشعار. حالة القراءة خاصة بكل مستلم: غير مقروء iff read_at IS NULL. in_app_visible يفصل ظهور المنصة عن Push.';

create table if not exists public.notification_preferences (
  user_id           uuid not null references public.profiles (id) on delete cascade,
  notification_type text not null,
  in_app_enabled    boolean not null default true,
  push_enabled      boolean not null default false,
  updated_at        timestamptz not null default now(),

  constraint notification_preferences_pkey primary key (user_id, notification_type),
  constraint notification_preferences_type_chk check (notification_type in (
    'announcement','schedule','lecture_resource','exam','administrative'))
);
comment on table public.notification_preferences is
  'تفضيلات لكل نوع. لا صفوف تلقائية: الغياب = in_app true و push false.';

create table if not exists public.push_subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  endpoint     text not null,
  p256dh       text not null,
  auth         text not null,
  device_label text,
  user_agent   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz,

  constraint push_subscriptions_unique unique (user_id, endpoint),
  constraint push_subscriptions_endpoint_len check (char_length(endpoint) between 1 and 2048),
  constraint push_subscriptions_keys_len check (
    char_length(p256dh) between 1 and 512 and char_length(auth) between 1 and 256),
  constraint push_subscriptions_optional_len check (
    (device_label is null or char_length(device_label) <= 200)
    and (user_agent is null or char_length(user_agent) <= 200))
);
comment on table public.push_subscriptions is
  'اشتراكات Push للأجهزة. مفاتيح الاشتراك أسرار: لا تُعرض في واجهة ولا تُسجَّل.';

create table if not exists public.notification_outbox (
  id               uuid primary key default gen_random_uuid(),
  recipient_id     uuid not null references public.notification_recipients (id) on delete cascade,
  channel          text not null default 'push',
  status           text not null default 'pending',
  attempt_count    integer not null default 0,
  next_attempt_at  timestamptz,
  last_attempt_at  timestamptz,
  sent_at          timestamptz,
  last_error_code  text,
  last_error_summary text,
  locked_at        timestamptz,
  locked_by        text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint notification_outbox_unique unique (recipient_id, channel),
  constraint notification_outbox_channel_chk check (channel = 'push'),
  constraint notification_outbox_status_chk check (status in (
    'pending','processing','sent','failed','cancelled')),
  constraint notification_outbox_attempts_chk check (attempt_count >= 0),
  constraint notification_outbox_error_len check (
    (last_error_code is null or char_length(last_error_code) <= 40)
    and (last_error_summary is null or char_length(last_error_summary) <= 300))
);
comment on table public.notification_outbox is
  'مهمة Push واحدة لكل مستلم. delivered غير مستخدم (لا إثبات تسليم في Web Push).';

create table if not exists public.notification_delivery_attempts (
  id             uuid primary key default gen_random_uuid(),
  outbox_id      uuid not null references public.notification_outbox (id) on delete cascade,
  attempt_no     integer not null,
  outcome        text not null,
  provider_status integer,
  error_summary  text,
  created_at     timestamptz not null default now(),

  constraint notification_attempts_unique unique (outbox_id, attempt_no),
  constraint notification_attempts_no_chk check (attempt_no > 0),
  constraint notification_attempts_outcome_chk check (outcome in (
    'sent','failed_transient','failed_permanent','skipped')),
  constraint notification_attempts_error_len check (
    error_summary is null or char_length(error_summary) <= 300)
);
comment on table public.notification_delivery_attempts is
  'سجل محاولات الإرسال. كل محاولة صف مستقل للمهمة نفسها (بلا تكرار مهمة).';

-- ============================ 2) الفهارس ============================
create index if not exists notification_events_status_created_idx
  on public.notification_events (status, created_at);
create index if not exists notification_events_source_idx
  on public.notification_events (source_type, source_id);
create index if not exists notifications_university_created_idx
  on public.notifications (university_id, created_at desc);
create index if not exists notifications_type_created_idx
  on public.notifications (notification_type, created_at desc);
create index if not exists notification_targets_notification_idx
  on public.notification_targets (notification_id);
-- لقطة جمهور بلا تكرار لنفس الإشعار ونفس combination الأبعاد.
create unique index if not exists notification_targets_unique_dims
  on public.notification_targets (
    notification_id,
    coalesce(college_id,    '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(major_id,      '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(level_id,      '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(cohort_id,     '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(section_id,    '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(target_user_id,'00000000-0000-0000-0000-000000000000'::uuid)
  );
create index if not exists notification_recipients_user_unread_idx
  on public.notification_recipients (user_id, read_at, created_at desc);
create index if not exists notification_recipients_notification_idx
  on public.notification_recipients (notification_id);
create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);
create index if not exists notification_outbox_pending_idx
  on public.notification_outbox (status, next_attempt_at, created_at);
create index if not exists notification_attempts_outbox_idx
  on public.notification_delivery_attempts (outbox_id, attempt_no);

-- ============================ 3) updated_at ============================
drop trigger if exists trg_notification_preferences_updated_at on public.notification_preferences;
create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists trg_push_subscriptions_updated_at on public.push_subscriptions;
create trigger trg_push_subscriptions_updated_at
  before update on public.push_subscriptions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_notification_outbox_updated_at on public.notification_outbox;
create trigger trg_notification_outbox_updated_at
  before update on public.notification_outbox
  for each row execute function public.set_updated_at();

-- ============================ 4) Trigger تسجيل الحدث (E1) ============================
-- يُدرج صفاً في notification_events فقط. لا HTTP، لا Push، لا إنشاء مستلمين هنا.
create or replace function public.notification_source_event_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source_type text;
  v_kind        text;
  v_version     text;
  v_fields      text[];
  v_material    boolean := false;
  v_i          integer;
  v_status     text;
  v_university uuid;
begin
  v_source_type := case tg_table_name
    when 'announcements'            then 'announcement'
    when 'academic_calendar_events' then 'calendar_event'
    when 'exams'                    then 'exam'
    when 'schedules'                then 'schedule'
    when 'lectures'                 then 'lecture'
    when 'resources'                then 'resource'
    else null
  end;
  if v_source_type is null then return null; end if;

  v_status := new.status;

  if v_source_type in ('announcement','calendar_event') then
    -- المسودة أو الأرشفة لا تُطلق حدثاً.
    if v_status <> 'published' then return null; end if;

    if tg_op = 'INSERT' or old.status is distinct from 'published' then
      v_kind := 'published';
      v_version := coalesce(new.published_at, new.updated_at, now())::text;
    else
      -- إعلان/حدث منشور: فقط التعديل الجوهري يستحق إشعار تحديث.
      v_fields := case v_source_type
        when 'announcement' then array['title','body','priority','starts_at','ends_at']
        else array['title','starts_at','ends_at']
      end;
      for v_i in 1 .. coalesce(array_length(v_fields, 1), 0) loop
        if to_jsonb(new)->>v_fields[v_i] is distinct from to_jsonb(old)->>v_fields[v_i] then
          v_material := true;
          exit;
        end if;
      end loop;
      if not v_material then return null; end if;
      v_kind := 'materially_updated';
      v_version := new.updated_at::text;
    end if;
  else
    -- الإلغاء/الأرشفة لا يُطلق إشعاراً.
    if v_status in ('cancelled','archived') then return null; end if;
    if tg_op = 'INSERT' then
      v_kind := 'created';
      v_version := coalesce(new.created_at, now())::text;
    else
      v_fields := case v_source_type
        when 'exam'     then array['exam_date','exam_type','title','location']
        when 'schedule' then array['day_of_week','start_time','end_time','room']
        when 'lecture'  then array['lecture_date','start_time','end_time','room','topic']
        else array['title']
      end;
      for v_i in 1 .. coalesce(array_length(v_fields, 1), 0) loop
        if to_jsonb(new)->>v_fields[v_i] is distinct from to_jsonb(old)->>v_fields[v_i] then
          v_material := true;
          exit;
        end if;
      end loop;
      if not v_material then return null; end if;
      v_kind := 'materially_updated';
      v_version := new.updated_at::text;
    end if;
  end if;

  -- الجامعة تُشتق من صف المصدر (من الطرح للاختبار/الجدول/المحاضرة).
  if v_source_type in ('exam','schedule','lecture') then
    select o.university_id into v_university
    from public.course_offerings o where o.id = new.offering_id;
  else
    v_university := new.university_id;
  end if;
  if v_university is null then return null; end if;

  insert into public.notification_events (
    idempotency_key, source_type, source_id, actor_profile_id, event_kind,
    source_version, university_id, metadata, status, created_at
  ) values (
    v_source_type || ':' || new.id::text || ':' || v_kind || ':' || v_version,
    v_source_type, new.id, auth.uid(), v_kind, v_version, v_university,
    jsonb_build_object('status', v_status), 'pending', now()
  )
  on conflict (idempotency_key) do nothing;

  return null;
end $$;
comment on function public.notification_source_event_guard() is
  'Trigger AFTER INSERT/UPDATE على مصادر المحتوى: يُدرج حدثاً خاماً فقط (بلا HTTP).';

drop trigger if exists trg_notification_event_announcements on public.announcements;
create trigger trg_notification_event_announcements
  after insert or update on public.announcements
  for each row execute function public.notification_source_event_guard();

drop trigger if exists trg_notification_event_calendar on public.academic_calendar_events;
create trigger trg_notification_event_calendar
  after insert or update on public.academic_calendar_events
  for each row execute function public.notification_source_event_guard();

drop trigger if exists trg_notification_event_exams on public.exams;
create trigger trg_notification_event_exams
  after insert or update on public.exams
  for each row execute function public.notification_source_event_guard();

drop trigger if exists trg_notification_event_schedules on public.schedules;
create trigger trg_notification_event_schedules
  after insert or update on public.schedules
  for each row execute function public.notification_source_event_guard();

drop trigger if exists trg_notification_event_lectures on public.lectures;
create trigger trg_notification_event_lectures
  after insert or update on public.lectures
  for each row execute function public.notification_source_event_guard();

drop trigger if exists trg_notification_event_resources on public.resources;
create trigger trg_notification_event_resources
  after insert or update on public.resources
  for each row execute function public.notification_source_event_guard();

-- ============================ 5) الدوال المغلقة ============================
-- 5.1 هل المستخدم مستلم هذا الإشعار؟ (تُستخدم في RLS وRealtime)
create or replace function public.notification_is_recipient(p_notification uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.notification_recipients r
    where r.notification_id = p_notification and r.user_id = auth.uid()
  );
$$;

-- 5.2 حلّ أبعاد الجمهور من مصدر الحدث (دالة داخلية — لا تُمنح لـauthenticated).
create or replace function public.notification_event_targets(p_event uuid)
returns table (
  university_id  uuid,
  college_id     uuid,
  department_id  uuid,
  major_id       uuid,
  level_id       uuid,
  cohort_id      uuid,
  section_id     uuid,
  target_user_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.notification_events%rowtype;
begin
  select * into v from public.notification_events where id = p_event;
  if not found then return; end if;

  if v.source_type = 'announcement' then
    if exists (select 1 from public.announcements a
               where a.id = v.source_id and a.audience_scope = 'university') then
      return query
        select v.university_id, null::uuid, null::uuid, null::uuid,
               null::uuid, null::uuid, null::uuid, null::uuid;
    else
      return query
        select t.university_id, t.college_id, t.department_id, t.major_id,
               t.level_id, t.cohort_id, t.section_id, null::uuid
        from public.announcement_targets t
        where t.announcement_id = v.source_id;
    end if;
  elsif v.source_type = 'calendar_event' then
    return query
      select e.university_id, e.college_id, null::uuid, e.major_id,
             e.level_id, e.cohort_id, null::uuid, null::uuid
      from public.academic_calendar_events e where e.id = v.source_id;
  elsif v.source_type = 'exam' then
    return query
      select o.university_id, o.college_id, null::uuid, o.major_id,
             o.level_id, o.cohort_id, o.section_id, null::uuid
      from public.exams s join public.course_offerings o on o.id = s.offering_id
      where s.id = v.source_id;
  elsif v.source_type = 'schedule' then
    return query
      select o.university_id, o.college_id, null::uuid, o.major_id,
             o.level_id, o.cohort_id, o.section_id, null::uuid
      from public.schedules s join public.course_offerings o on o.id = s.offering_id
      where s.id = v.source_id;
  elsif v.source_type = 'lecture' then
    return query
      select o.university_id, o.college_id, null::uuid, o.major_id,
             o.level_id, o.cohort_id, o.section_id, null::uuid
      from public.lectures l join public.course_offerings o on o.id = l.offering_id
      where l.id = v.source_id;
  elsif v.source_type = 'resource' then
    return query
      select r.university_id, r.college_id, null::uuid, r.major_id,
             r.level_id, r.cohort_id, r.section_id, null::uuid
      from public.resources r where r.id = v.source_id;
  end if;
end $$;

-- 5.3 إنشاء الإشعار والمستلمين ومهام Push من حدث واحد (ذري + idempotent).
create or replace function public.notification_create_from_event(p_event uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event          public.notification_events%rowtype;
  v_permission     text;
  v_type           text;
  v_title          text;
  v_body           text;
  v_path           text;
  v_notification   uuid;
  v_target         record;
  v_student        record;
  v_in_app         boolean;
  v_push           boolean;
  v_recipient      uuid;
begin
  if auth.uid() is null then
    raise exception 'غير مصرّح: لا جلسة مصادَقة لإنشاء إشعار.' using errcode = '42501';
  end if;

  select * into v_event from public.notification_events where id = p_event for update;
  if not found then
    raise exception 'الحدث غير موجود.' using errcode = 'P0002';
  end if;
  if v_event.status <> 'pending' then
    -- idempotency: المعالجة السابقة تُعيد رقم الإشعار ولا تُنشئ شيئاً جديداً.
    select id into v_notification from public.notifications where event_id = p_event;
    return v_notification;
  end if;

  v_permission := case v_event.source_type
    when 'announcement'    then 'announcements.publish'
    when 'calendar_event'  then 'calendar.publish'
    when 'exam'            then 'exams.manage'
    when 'schedule'        then 'schedules.manage'
    when 'lecture'         then 'schedules.manage'
    when 'resource'        then 'library.manage'
    else null
  end;
  if v_permission is null
     or not public.has_permission(v_permission)
     or not public.scope_covers(p_university => v_event.university_id) then
    raise exception 'غير مصرّح: الصلاحية أو النطاق لا يسمحان بمعالجة هذا الحدث.' using errcode = '42501';
  end if;

  v_type := case v_event.source_type
    when 'announcement'   then 'announcement'
    when 'calendar_event' then 'administrative'
    when 'exam'           then 'exam'
    when 'schedule'       then 'schedule'
    else 'lecture_resource'
  end;

  -- المحتوى: لا أسماء طلاب ولا درجات ولا مسارات تخزين.
  if v_event.source_type = 'announcement' then
    select a.title, a.body into v_title, v_body
      from public.announcements a where a.id = v_event.source_id;
    v_path := '/student/announcements';
  elsif v_event.source_type = 'calendar_event' then
    select e.title, coalesce(e.description, 'حدث جديد في التقويم الأكاديمي.') into v_title, v_body
      from public.academic_calendar_events e where e.id = v_event.source_id;
    v_path := '/student/calendar';
  elsif v_event.source_type = 'exam' then
    select 'اختبار: ' || coalesce(s.title, s.exam_type),
           'موعد الاختبار: ' || s.exam_date::text into v_title, v_body
      from public.exams s where s.id = v_event.source_id;
    v_path := '/student/exams';
  elsif v_event.source_type = 'schedule' then
    select 'تحديث الجدول الدراسي', 'طرأ تحديث على جدولك الدراسي.' into v_title, v_body;
    v_path := '/student/schedule';
  elsif v_event.source_type = 'lecture' then
    select coalesce(l.topic, 'محاضرة جديدة'), 'أُضيفت محاضرة جديدة: ' || l.lecture_date::text
      into v_title, v_body
      from public.lectures l where l.id = v_event.source_id;
    v_path := '/student/schedule';
  else
    select 'ملف جديد: ' || r.title, 'أُضيف ملف جديد إلى مكتبتك.'
      into v_title, v_body
      from public.resources r where r.id = v_event.source_id;
    v_path := '/student/library';
  end if;

  if v_title is null or v_body is null then
    update public.notification_events set status = 'skipped', processed_at = now()
      where id = p_event;
    return null;
  end if;
  v_title := left(v_title, 200);
  v_body  := left(v_body, 1000);

  insert into public.notifications (
    event_id, university_id, notification_type, event_type, title, body,
    action_path, source_type, source_id, created_by
  ) values (
    p_event, v_event.university_id, v_type, v_event.source_type, v_title, v_body,
    v_path, v_event.source_type, v_event.source_id, v_event.actor_profile_id
  )
  on conflict (event_id) do nothing
  returning id into v_notification;

  if v_notification is null then
    select id into v_notification from public.notifications where event_id = p_event;
  end if;

  for v_target in select * from public.notification_event_targets(p_event) loop
    -- تفويض المنشئ يجب أن يغطي كل بُعد من أبعاد الجمهور (اتجاه الكتابة).
    if not public.scope_covers(
      p_university => v_target.university_id,
      p_college    => v_target.college_id,
      p_department => v_target.department_id,
      p_major      => v_target.major_id,
      p_level      => v_target.level_id,
      p_cohort     => v_target.cohort_id,
      p_section    => v_target.section_id
    ) then
      continue;
    end if;

    insert into public.notification_targets (
      notification_id, university_id, college_id, department_id, major_id,
      level_id, cohort_id, section_id, target_user_id
    ) values (
      v_notification, v_target.university_id, v_target.college_id, v_target.department_id,
      v_target.major_id, v_target.level_id, v_target.cohort_id, v_target.section_id,
      v_target.target_user_id
    )
    on conflict do nothing;

    -- انتساب نشط فقط؛ كل الأبعاد المحددة تُطبَّق بـAND.
    for v_student in
      select distinct e.student_id
      from public.student_enrollments e
      join public.majors m on m.id = e.major_id
      join public.colleges c on c.id = m.college_id
      where e.status = 'active' and e.end_date is null
        and (v_target.university_id is null or c.university_id = v_target.university_id)
        and (v_target.college_id    is null or m.college_id   = v_target.college_id)
        and (v_target.department_id is null or m.department_id = v_target.department_id)
        and (v_target.major_id      is null or e.major_id      = v_target.major_id)
        and (v_target.level_id      is null or e.level_id      = v_target.level_id)
        and (v_target.cohort_id     is null or e.cohort_id     = v_target.cohort_id)
        and (v_target.section_id    is null or e.section_id    = v_target.section_id)
        and (v_target.target_user_id is null or e.student_id   = v_target.target_user_id)
    loop
      v_in_app := coalesce((
        select p.in_app_enabled from public.notification_preferences p
        where p.user_id = v_student.student_id and p.notification_type = v_type
      ), true);
      v_push := coalesce((
        select p.push_enabled from public.notification_preferences p
        where p.user_id = v_student.student_id and p.notification_type = v_type
      ), false);

      -- القناتان مستقلتان: صف المستلم يُنشأ إن كانت إحداهما مفعّلة،
      -- ويُعرض في المنصة فقط إن كان in_app مفعّلاً.
      if v_in_app or v_push then
        v_recipient := null;
        insert into public.notification_recipients (notification_id, user_id, in_app_visible)
        values (v_notification, v_student.student_id, v_in_app)
        on conflict (notification_id, user_id) do nothing
        returning id into v_recipient;

        if v_recipient is null then
          select id into v_recipient
          from public.notification_recipients
          where notification_id = v_notification and user_id = v_student.student_id;
        end if;

        if v_push then
          insert into public.notification_outbox (recipient_id, channel)
          values (v_recipient, 'push')
          on conflict (recipient_id, channel) do nothing;
        end if;
      end if;
    end loop;
  end loop;

  update public.notification_events set status = 'processed', processed_at = now()
    where id = p_event;
  return v_notification;
end $$;
comment on function public.notification_create_from_event(uuid) is
  'معالجة حدث واحد: تحقق صلاحية/نطاق، حل جمهور نشط، تفضيلات، إدراج ذري مع منع تكرار.';

-- 5.4 القراءة (خاصة بكل مستلم).
create or replace function public.notification_mark_read(p_recipient uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'غير مصرّح: لا جلسة مصادَقة.' using errcode = '42501';
  end if;
  update public.notification_recipients
    set read_at = now()
  where id = p_recipient and user_id = auth.uid() and read_at is null;
end $$;

create or replace function public.notification_mark_all_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  if auth.uid() is null then
    raise exception 'غير مصرّح: لا جلسة مصادَقة.' using errcode = '42501';
  end if;
  update public.notification_recipients
    set read_at = now()
  where user_id = auth.uid() and read_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function public.notification_unread_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) from public.notification_recipients
  where user_id = auth.uid() and read_at is null and archived_at is null
    and in_app_visible;
$$;

-- 5.5 ملخص إداري آمن للأرقام فقط (لا محتوى ولا مفاتيح اشتراك).
create or replace function public.notification_admin_summary(
  p_from   timestamptz default now() - interval '30 days',
  p_to     timestamptz default now(),
  p_type   text default null,
  p_status text default null
)
returns table (
  notifications_count bigint,
  recipients_count    bigint,
  unread_count        bigint,
  push_sent           bigint,
  push_failed         bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(distinct n.id),
    count(distinct r.id),
    count(distinct r.id) filter (where r.read_at is null and r.archived_at is null and r.in_app_visible),
    count(distinct o.id) filter (where o.status = 'sent'),
    count(distinct o.id) filter (where o.status = 'failed')
  from public.notifications n
  left join public.notification_recipients r on r.notification_id = n.id
  left join public.notification_outbox o on o.recipient_id = r.id
  where n.created_at between p_from and p_to
    and (p_type is null or n.notification_type = p_type)
    and (p_status is null or o.status = p_status)
    and (
      public.is_system_admin()
      or (public.has_permission('audit.read') and public.can_access_scope(n.university_id))
    );
$$;

-- ============================ 6) RLS والمنح ============================
alter table public.notification_events            enable row level security;
alter table public.notifications                  enable row level security;
alter table public.notification_targets           enable row level security;
alter table public.notification_recipients        enable row level security;
alter table public.notification_preferences       enable row level security;
alter table public.push_subscriptions             enable row level security;
alter table public.notification_outbox            enable row level security;
alter table public.notification_delivery_attempts enable row level security;

-- لا صلاحية لأي دور تطبيق على طابور الإرسال وسجل المحاولات.
revoke all on public.notification_outbox from anon, authenticated, public;
revoke all on public.notification_delivery_attempts from anon, authenticated, public;

revoke all on public.notification_events from anon, public;
revoke all on public.notifications from anon, public;
revoke all on public.notification_targets from anon, public;
revoke all on public.notification_recipients from anon, public;
revoke all on public.notification_preferences from anon, public;
revoke all on public.push_subscriptions from anon, public;

grant select on public.notification_events, public.notifications,
  public.notification_targets, public.notification_recipients to authenticated;
grant select, insert, update on public.notification_preferences,
  public.push_subscriptions to authenticated;
-- الكتابة في جداول الإشعار تتم عبر الدوال المغلقة فقط.
revoke insert, update, delete on public.notification_events, public.notifications,
  public.notification_targets, public.notification_recipients from authenticated;

drop policy if exists notification_events_select on public.notification_events;
create policy notification_events_select on public.notification_events
  for select to authenticated
  using (
    public.is_system_admin()
    or (public.has_permission('audit.read') and public.can_access_scope(university_id))
  );

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (
    public.notification_is_recipient(id)
    or public.is_system_admin()
    or (public.has_permission('audit.read') and public.can_access_scope(university_id))
  );

drop policy if exists notification_targets_select on public.notification_targets;
create policy notification_targets_select on public.notification_targets
  for select to authenticated
  using (
    public.is_system_admin()
    or (public.has_permission('audit.read') and public.can_access_scope(university_id))
  );

drop policy if exists notification_recipients_select on public.notification_recipients;
create policy notification_recipients_select on public.notification_recipients
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists notification_preferences_select on public.notification_preferences;
create policy notification_preferences_select on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());
drop policy if exists notification_preferences_insert on public.notification_preferences;
create policy notification_preferences_insert on public.notification_preferences
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists notification_preferences_update on public.notification_preferences;
create policy notification_preferences_update on public.notification_preferences
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists push_subscriptions_select on public.push_subscriptions;
create policy push_subscriptions_select on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
drop policy if exists push_subscriptions_insert on public.push_subscriptions;
create policy push_subscriptions_insert on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists push_subscriptions_update on public.push_subscriptions;
create policy push_subscriptions_update on public.push_subscriptions
  for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ============================ 7) منح الدوال ============================
revoke all on function public.notification_is_recipient(uuid) from public, anon, authenticated;
revoke all on function public.notification_event_targets(uuid) from public, anon, authenticated;
revoke all on function public.notification_create_from_event(uuid) from public, anon, authenticated;
revoke all on function public.notification_mark_read(uuid) from public, anon, authenticated;
revoke all on function public.notification_mark_all_read() from public, anon, authenticated;
revoke all on function public.notification_unread_count() from public, anon, authenticated;
revoke all on function public.notification_admin_summary(timestamptz,timestamptz,text,text)
  from public, anon, authenticated;

grant execute on function public.notification_is_recipient(uuid) to authenticated;
grant execute on function public.notification_create_from_event(uuid) to authenticated;
grant execute on function public.notification_mark_read(uuid) to authenticated;
grant execute on function public.notification_mark_all_read() to authenticated;
grant execute on function public.notification_unread_count() to authenticated;
grant execute on function public.notification_admin_summary(timestamptz,timestamptz,text,text)
  to authenticated;
-- notification_event_targets و notification_source_event_guard للاستخدام الداخلي فقط.

-- ============================ 8) Realtime (إشارة تغيّر فقط) ============================
alter table public.notification_recipients replica identity full;

do $pub$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'notification_recipients'
  ) then
    alter publication supabase_realtime add table public.notification_recipients;
  end if;
end $pub$;

-- ============================ 9) نهاية ============================
-- لا بيانات تجريبية، لا مفاتيح VAPID، لا إرسال Push من قاعدة البيانات.
