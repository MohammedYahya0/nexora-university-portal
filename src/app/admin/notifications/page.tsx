import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentUser, getViewerContext } from "@/lib/auth";
import { contextHasPermission, contextIsSystemAdmin } from "@/lib/auth/access";
import { AdminNotificationLog } from "@/features/notifications/components/admin-notification-log";
import {
  getAdminNotificationPage,
  getAdminNotificationSummary,
} from "@/features/notifications/server/notification-queries";

export const metadata: Metadata = {
  title: "سجل الإشعارات",
  description: "سجل إشعارات للقراءة فقط ضمن نطاق الوصول.",
};

// تقرأ الصفحة الجلسة والصلاحيات، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export default async function AdminNotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/admin/notifications");

  const context = await getViewerContext();
  const allowed = contextIsSystemAdmin(context) || contextHasPermission(context, "audit.read");
  // الفحص هنا للعرض فقط؛ القرار النهائي في RLS ودوال الاستعلام نفسها.
  if (!allowed) redirect("/");

  const [summary, page] = await Promise.all([
    getAdminNotificationSummary({}),
    getAdminNotificationPage({}, { offset: 0 }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="سجل الإشعارات"
        description="أرقام وقائمة الإشعارات ضمن نطاقك. هذه الواجهة للقراءة فقط ولا تمنح صلاحية إرسال أو تعديل."
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin" },
          { label: "سجل الإشعارات" },
        ]}
      />

      <AdminNotificationLog initialSummary={summary} initialPage={page} />
    </div>
  );
}
