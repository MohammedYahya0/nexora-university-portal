/**
 * أنواع مشتركة لنظام الإشعارات — المرحلة الخامسة (D).
 *
 * ملف عادي (بلا `use server`) لأنه يحمل ثوابت وأنواعاً فقط، ويُستورد من
 * الوحدات الخادمية ومن الواجهات في خطوة لاحقة. لا يحتوي على أي بيانات حساسة.
 */

import type { NotificationType } from "@/types/database";

/** أنواع الإشعارات الخمسة المعتمدة في التفضيلات (ترحيل 023). */
export const NOTIFICATION_TYPES: readonly NotificationType[] = [
  "announcement",
  "schedule",
  "lecture_resource",
  "exam",
  "administrative",
];

/** القيم الفعّالة لتفضيل نوع واحد (الغياب في قاعدة البيانات = هذه القيم). */
export type NotificationPreference = {
  inAppEnabled: boolean;
  pushEnabled: boolean;
};

/** تفضيلات المستخدم لكل الأنواع، مُعاد ملؤها بالقيم الافتراضية. */
export type NotificationPreferences = Record<NotificationType, NotificationPreference>;

export type PreferenceMutationResult = {
  ok: boolean;
  message?: string;
};

export type SubscriptionMutationResult = {
  ok: boolean;
  message?: string;
};

/** بيانات جهاز غير حساسة للعرض في الإعدادات (بلا endpoint ولا مفاتيح). */
export type PushSubscriptionDevice = {
  id: string;
  deviceLabel: string | null;
  createdAt: string;
  revokedAt: string | null;
};

export type NotificationDispatchResult = {
  processed: number;
  failed: number;
};

/** تسميات أنواع الإشعارات للعرض في الواجهات (الخطوة F). */
export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  announcement: "إعلان",
  schedule: "جدول دراسي",
  lecture_resource: "محاضرة أو ملف",
  exam: "اختبار",
  administrative: "إداري",
};

/** تسميات حالات مهمة Push في السجل الإداري للقراءة فقط. */
export const NOTIFICATION_OUTBOX_STATUS_LABELS: Record<string, string> = {
  pending: "بانتظار المعالجة",
  processing: "قيد المعالجة",
  sent: "قُبِل للإرسال",
  failed: "فشل",
  cancelled: "مُلغى",
};
