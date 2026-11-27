/**
 * الإعلانات التجريبية.
 * التواريخ ثابتة حول الفصل الدراسي 2026/2027 لأغراض العرض.
 */

import type { Announcement, AnnouncementCategory, AnnouncementPriority } from "@/types";

function announcement(
  id: string,
  title: string,
  body: string,
  category: AnnouncementCategory,
  priority: AnnouncementPriority,
  audience: string,
  author: string,
  publishedAt: string,
  pinned = false,
): Announcement {
  return {
    id,
    title,
    body,
    category,
    priority,
    audience,
    author,
    publishedAt,
    pinned,
  };
}

export const announcements: Announcement[] = [
  announcement(
    "ann-01",
    "بدء التسجيل للاختبارات النصفية للمستوى الرابع",
    "يبدأ التسجيل للاختبارات النصفية للفصل الدراسي الأول اعتباراً من يوم الأحد القادم. على جميع الطلاب مراجعة الجدول المعلن والتأكد من عدم وجود تعارض بين المقررات، ومراجعة مندوب الدفعة عند وجود أي إشكال قبل انتهاء فترة التسجيل.",
    "exams",
    "urgent",
    "المستوى الرابع — علوم مالية ومصرفية",
    "مندوب الدفعة",
    "2026-11-12T09:00:00",
    true,
  ),
  announcement(
    "ann-02",
    "تحديث جدول محاضرات مقرر إدارة المخاطر المصرفية",
    "تم تعديل موعد محاضرة يوم الاثنين لمقرر FIN402 لتبدأ الساعة 08:00 بدلاً من 09:45، وذلك لتعارض القاعة. يرجى الالتزام بالجدول المحدّث.",
    "academic",
    "important",
    "المستوى الرابع — علوم مالية ومصرفية",
    "شؤون الكلية",
    "2026-11-10T11:30:00",
    true,
  ),
  announcement(
    "ann-03",
    "رفع محاضرات مقرر التحليل المالي والاستثمار",
    "تم رفع محاضرات الوحدة الثالثة والرابعة في مكتبة الملفات، مع أوراق العمل الخاصة بالتمارين. يُنصح بمراجعتها قبل محاضرة يوم الأربعاء.",
    "academic",
    "normal",
    "المستوى الرابع — علوم مالية ومصرفية",
    "د. نادية الشرعبي",
    "2026-11-09T14:10:00",
  ),
  announcement(
    "ann-04",
    "ورشة تعريفية: صيغ التمويل الإسلامي في العمل المصرفي",
    "تنظم الكلية ورشة تعريفية حول تطبيقات صيغ التمويل الإسلامي في المصارف، يقدمها مختصون من القطاع المصرفي. الحضور متاح لجميع طلاب المستوى الرابع، ويُمنح شهادة حضور.",
    "events",
    "normal",
    "كلية العلوم الإدارية والمالية",
    "شؤون الكلية",
    "2026-11-07T08:00:00",
  ),
  announcement(
    "ann-05",
    "إجازة رسمية بمناسبة العيد الوطني",
    "تتوقف الدراسة في جميع الكليات بمناسبة العيد الوطني، وتُستأنف المحاضرات في اليوم التالي وفق الجدول المعتاد.",
    "general",
    "important",
    "جميع الطلاب",
    "إدارة الجامعة",
    "2026-11-05T07:45:00",
  ),
  announcement(
    "ann-06",
    "تذكير: سداد الرسوم الدراسية للفصل الحالي",
    "على الطلاب الذين لم يسددوا الرسوم الدراسية للفصل الحالي مراجعة قسم الحسابات قبل نهاية الشهر لتجنب تعليق الخدمات الأكاديمية.",
    "administrative",
    "important",
    "جميع الطلاب",
    "قسم الحسابات",
    "2026-11-03T10:20:00",
  ),
  announcement(
    "ann-07",
    "إتاحة جدول الاختبارات العملية",
    "تم نشر جدول الاختبارات العملية لمقرر الأساليب الكمية والإحصاء التطبيقي. تُقام الاختبارات في معمل الحاسب وفق المجموعات المعلنة.",
    "exams",
    "normal",
    "المستوى الرابع — علوم مالية ومصرفية",
    "شؤون الكلية",
    "2026-10-30T12:00:00",
  ),
  announcement(
    "ann-08",
    "استقبال طلبات تغيير التخصص",
    "تستقبل شؤون الكلية طلبات تغيير التخصص خلال الفترة المحددة في التقويم الأكاديمي، وفق الضوابط المعتمدة وبعد موافقة رئيس القسم المختص.",
    "administrative",
    "normal",
    "جميع الطلاب",
    "شؤون الكلية",
    "2026-10-26T09:15:00",
  ),
];

export const announcementCategoryLabels: Record<AnnouncementCategory, string> = {
  academic: "أكاديمي",
  administrative: "إداري",
  exams: "اختبارات",
  events: "فعاليات",
  general: "عام",
};

export const announcementPriorityLabels: Record<AnnouncementPriority, string> = {
  normal: "عادي",
  important: "مهم",
  urgent: "عاجل",
};

export function getAnnouncement(id: string): Announcement | undefined {
  return announcements.find((item) => item.id === id);
}

/** الأحدث أولاً، مع تثبيت الإعلانات المثبّتة في المقدمة */
export const latestAnnouncements: Announcement[] = [...announcements].sort((a, b) => {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return b.publishedAt.localeCompare(a.publishedAt);
});
