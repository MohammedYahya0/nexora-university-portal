import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentUser } from "@/lib/auth";
import { NotificationSettings } from "@/features/notifications/components/notification-settings";
import { getNotificationPreferences } from "@/features/notifications/server/preferences";
import { listPushSubscriptionDevices } from "@/features/notifications/server/subscriptions";

export const metadata: Metadata = {
  title: "إعدادات الإشعارات",
  description: "تفضيلات الإشعارات الداخلية وحالة أجهزة Push.",
};

// تقرأ الصفحة الجلسة (cookies)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export default async function NotificationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/settings/notifications");

  const [preferences, devices] = await Promise.all([
    getNotificationPreferences(),
    listPushSubscriptionDevices(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إعدادات الإشعارات"
        description="تحكّم بما يصلك من إشعارات داخل التطبيق، وتعرّف على حالة Push دون افتراض أنه مُفعّل."
        breadcrumbs={[
          { label: "الرئيسية", href: "/" },
          { label: "الإشعارات", href: "/notifications" },
          { label: "الإعدادات" },
        ]}
      />

      <NotificationSettings initialPreferences={preferences} initialDevices={devices} />
    </div>
  );
}
