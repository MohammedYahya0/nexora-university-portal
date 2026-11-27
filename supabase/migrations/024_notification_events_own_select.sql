-- =============================================================================
-- 024_notification_events_own_select.sql
-- المرحلة الخامسة — الخطوة D: قراءة مقيدة لأحداث الإشعار التي أنشأها المستخدم.
--
-- المشكلة: سياسة 023 كانت تسمح بقراءة notification_events لـsystem_admin أو
-- لمن يملك audit.read فقط. مدير الكلية والمندوب يملكان صلاحيات المحتوى
-- (schedules.manage / announcements.publish / ...) لكن بلا audit.read، فلا
-- يستطيعان قراءة معرّف الحدث الذي أنشأه Trigger عند كتابتهما للمحتوى، وبالتالي
-- لا يمكنهما استدعاء notification_create_from_event بجلسهما.
--
-- الحل المعتمد من المالك: إضافة شرط ثالث مقيد — صاحب الحدث وحده (
-- actor_profile_id = auth.uid()) وبشرط تقاطع نطاقه مع جامعة الحدث.
-- لا صلاحية تطبيق جديدة، لا RPC جديد، لا منح execute جديدة، لا بيانات جديدة.
-- السياسات الأصلية (system_admin / audit.read) تبقى كما هي.
--
-- idempotent: إعادة تشغيل الترحيل تُعيد إنشاء السياسة بالتعريف نفسه.
-- =============================================================================

drop policy if exists notification_events_select on public.notification_events;
create policy notification_events_select on public.notification_events
  for select to authenticated
  using (
    public.is_system_admin()
    or (public.has_permission('audit.read') and public.can_access_scope(university_id))
    or (
      actor_profile_id = auth.uid()
      and public.scope_intersects(
        university_id, null, null, null, null, null, null)
    )
  );

comment on policy notification_events_select on public.notification_events is
  'قراءة الأحداث: مدير النظام، أو audit.read داخل النطاق، أو صاحب الحدث نفسه ضمن نطاقه.';
