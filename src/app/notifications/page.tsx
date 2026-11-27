import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Settings2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { NotificationCenter } from "@/features/notifications/components/notification-center";
import {
  getNotificationPage,
  getUnreadNotificationCount,
} from "@/features/notifications/server/notification-queries";

export const metadata: Metadata = {
  title: "الإشعارات",
  description: "مركز الإشعارات الداخلي — بيانات حقيقية محمية بسياسات الوصول.",
};

// تقرأ الصفحة الجلسة (cookies)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/notifications");

  const [page, unreadCount] = await Promise.all([
    getNotificationPage({ offset: 0 }),
    getUnreadNotificationCount(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الإشعارات"
        description="تابع الإشعارات المرسلة إليك حسب انتسابك وصلاحياتك. التحديث المباشر يعمل كإشارة لإعادة جلب البيانات من قاعدة البيانات."
        breadcrumbs={[{ label: "الرئيسية", href: "/" }, { label: "الإشعارات" }]}
        actions={
          <Button variant="outline" size="sm" href="/settings/notifications" icon={<Settings2 />}>
            إعدادات الإشعارات
          </Button>
        }
      />

      <NotificationCenter
        userId={user.id}
        initialPage={page}
        initialUnreadCount={unreadCount}
      />

      <p className="text-xs text-muted-foreground">
        <Link href="/settings/notifications" className="text-accent hover:underline">
          إدارة تفضيلات الإشعارات وأجهزة Push
        </Link>
      </p>
    </div>
  );
}
