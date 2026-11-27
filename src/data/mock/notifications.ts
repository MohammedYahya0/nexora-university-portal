/**
 * الإشعارات التجريبية.
 */

import type { NotificationItem } from "@/types";

export const notifications: NotificationItem[] = [
  {
    id: "ntf-01",
    title: "اختبار عملي اليوم",
    body: "لديك اختبار عملي في مقرر الأساليب الكمية والإحصاء التطبيقي الساعة 09:45 في معمل الحاسب.",
    createdAt: "2026-11-15T07:00:00",
    read: false,
    kind: "exams",
  },
  {
    id: "ntf-02",
    title: "تحديث الجدول",
    body: "تم تعديل موعد محاضرة إدارة المخاطر المصرفية يوم الاثنين إلى 08:00.",
    createdAt: "2026-11-10T11:35:00",
    read: false,
    kind: "academic",
  },
  {
    id: "ntf-03",
    title: "ملفات جديدة في مكتبتك",
    body: "أضاف د. سامي الحداد محاضرة 3 الخاصة بتقييم المخاطر الائتمانية.",
    createdAt: "2026-11-13T10:05:00",
    read: false,
    kind: "academic",
  },
  {
    id: "ntf-04",
    title: "تذكير بسداد الرسوم",
    body: "يتبقى أقل من أسبوعين على آخر موعد لسداد الرسوم الدراسية للفصل الحالي.",
    createdAt: "2026-11-08T09:00:00",
    read: true,
    kind: "administrative",
  },
  {
    id: "ntf-05",
    title: "إعلان عاجل",
    body: "بدء التسجيل للاختبارات النصفية للمستوى الرابع.",
    createdAt: "2026-11-12T09:05:00",
    read: true,
    kind: "exams",
  },
  {
    id: "ntf-06",
    title: "ورشة تعريفية",
    body: "ورشة عن صيغ التمويل الإسلامي في العمل المصرفي — الحضور متاح.",
    createdAt: "2026-11-07T08:10:00",
    read: true,
    kind: "events",
  },
];

export const unreadNotificationsCount = notifications.filter((item) => !item.read).length;

export const sortedNotifications: NotificationItem[] = [...notifications].sort((a, b) =>
  b.createdAt.localeCompare(a.createdAt),
);
