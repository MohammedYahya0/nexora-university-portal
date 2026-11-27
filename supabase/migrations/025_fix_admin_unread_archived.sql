-- ============================================================================
-- تصحيح عدّاد الإشعارات غير المقروءة في الملخص الإداري
-- ============================================================================
-- الخلل: دالة `notification_admin_summary` في الترحيل 023 كانت تحسب
-- `unread_count` بلا شرط `archived_at is null`، بعكس دالة `notification_unread_count`
-- واستعلام صفحة المستخدم، فبالغت لوحة الإدارة في عدد الإشعارات غير المقروءة.
--
-- هذا الترحيل يُعيد تعريف الدالة فقط (create or replace) ليصلح قاعدة بيانات
-- شُغّل عليها الترحيل 023 بالفعل. التغيير file-only ولم يُطبَّق على أي قاعدة
-- بيانات من قِبل هذه المراجعة؛ تطبيقه مشروط بموافقة المالك.
-- ============================================================================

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
