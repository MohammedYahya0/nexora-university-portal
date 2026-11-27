import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "الإشعارات",
  description: "تم نقل مركز الإشعارات إلى المسار الموحّد.",
};

/**
 * المسار القديم للإشعارات — المرحلة الخامسة (الخطوة F).
 * يُحوَّل إلى المركز الموحّد `/notifications` (القرار د4). لا تُعرض هنا أي
 * إشعارات، ولا تُقرأ أي بيانات من هذا المسار.
 */
export default function LegacyStudentNotificationsPage(): never {
  redirect("/notifications");
}
