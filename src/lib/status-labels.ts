/**
 * تسميات وألوان حالات السجلات الأكاديمية — وحدة نقية آمنة للعميل.
 *
 * لا تعتمد الحالة على اللون وحده؛ يُرفق كل شارة بأيقونة ونص عربي واضح.
 */

import type { StatusTone } from "@/components/ui/status-badge";

/** تسميات حالة السجل العامة (جامعة/كلية/قسم/تخصص/مستوى/شعبة). */
export const RECORD_STATUS_LABELS: Record<string, string> = {
  active: "نشط",
  inactive: "معطّل",
  archived: "مؤرشف",
};

/** تسميات حالة الدفعة. */
export const COHORT_STATUS_LABELS: Record<string, string> = {
  active: "نشطة",
  closed: "مغلقة",
  archived: "مؤرشفة",
};

/** تسميات حالة السنة/الفصل الدراسي. */
export const PERIOD_STATUS_LABELS: Record<string, string> = {
  planned: "مخطّط",
  open: "مفتوح",
  closed: "مغلق",
  archived: "مؤرشف",
};

/** تسميات حالة الحصة/المحاضرة. */
export const SCHEDULE_STATUS_LABELS: Record<string, string> = {
  scheduled: "مجدولة",
  cancelled: "ملغاة",
  modified: "معدّلة",
  archived: "مؤرشفة",
};

/** تسميات نوع الحصة. */
export const SESSION_TYPE_LABELS: Record<string, string> = {
  lecture: "محاضرة",
  lab: "مختبر",
  tutorial: "تمارين",
  seminar: "ندوة",
  other: "أخرى",
};

/** التسمية العربية لنوع الحصة، مع بديل آمن. */
export function sessionTypeLabel(value: string): string {
  return SESSION_TYPE_LABELS[value] ?? value;
}

/* ============================ الإعلانات (المرحلة الرابعة) ============================ */

/** تسميات حالة الإعلان. */
export const ANNOUNCEMENT_STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  published: "منشور",
  archived: "مؤرشف",
};

/** تسميات أولوية الإعلان. */
export const ANNOUNCEMENT_PRIORITY_LABELS: Record<string, string> = {
  low: "منخفضة",
  normal: "عادية",
  high: "عالية",
  urgent: "عاجلة",
};

/** تسميات نطاق جمهور الإعلان. */
export const ANNOUNCEMENT_AUDIENCE_LABELS: Record<string, string> = {
  university: "عموم الجامعة",
  targeted: "موجّه",
};

/** التسمية العربية لأولوية الإعلان، مع بديل آمن. */
export function announcementPriorityLabel(value: string): string {
  return ANNOUNCEMENT_PRIORITY_LABELS[value] ?? value;
}

/** التسمية العربية لنطاق جمهور الإعلان، مع بديل آمن. */
export function announcementAudienceLabel(value: string): string {
  return ANNOUNCEMENT_AUDIENCE_LABELS[value] ?? value;
}

/* ============================ المكتبة الإلكترونية (المرحلة الرابعة) ============================ */

/** تسميات حالة مورد المكتبة. */
export const RESOURCE_STATUS_LABELS: Record<string, string> = {
  active: "نشط",
  archived: "مؤرشف",
};

/** تسميات نوع محتوى مورد المكتبة. */
export const RESOURCE_TYPE_LABELS: Record<string, string> = {
  lecture: "محاضرة",
  summary: "ملخّص",
  reference: "مرجع",
  book: "كتاب",
  assignment: "واجب",
  sample: "نموذج",
  other: "أخرى",
};

/** التسمية العربية لنوع محتوى المورد، مع بديل آمن. */
export function resourceTypeLabel(value: string): string {
  return RESOURCE_TYPE_LABELS[value] ?? value;
}

/* ============================ الاختبارات والتقويم (المرحلة الرابعة — G) ============================ */

/** تسميات أنواع الاختبارات. */
export const EXAM_TYPE_LABELS: Record<string, string> = {
  midterm: "نصفي",
  final: "نهائي",
  quiz: "قصير",
  practical: "عملي",
  oral: "شفوي",
  other: "أخرى",
};

/** تسميات حالات الاختبارات. */
export const EXAM_STATUS_LABELS: Record<string, string> = {
  scheduled: "مجدولة",
  cancelled: "ملغاة",
  modified: "معدّلة",
  archived: "مؤرشفة",
};

/** تسميات أنواع أحداث التقويم الأكاديمي. */
export const CALENDAR_EVENT_TYPE_LABELS: Record<string, string> = {
  semester_start: "بداية الفصل",
  semester_end: "نهاية الفصل",
  holiday: "إجازة",
  exam_period: "فترة اختبارات",
  registration: "تسجيل",
  event: "فعالية",
  other: "أخرى",
};

/** تسميات حالات أحداث التقويم. */
export const CALENDAR_EVENT_STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  published: "منشور",
  archived: "مؤرشف",
};

/** التسمية العربية لنوع الاختبار، مع بديل آمن. */
export function examTypeLabel(value: string): string {
  return EXAM_TYPE_LABELS[value] ?? value;
}

/** التسمية العربية لحالة الاختبار، مع بديل آمن. */
export function examStatusLabel(value: string): string {
  return EXAM_STATUS_LABELS[value] ?? value;
}

/** التسمية العربية لنوع حدث التقويم، مع بديل آمن. */
export function calendarEventTypeLabel(value: string): string {
  return CALENDAR_EVENT_TYPE_LABELS[value] ?? value;
}

/** التسمية العربية لحالة حدث التقويم، مع بديل آمن. */
export function calendarEventStatusLabel(value: string): string {
  return CALENDAR_EVENT_STATUS_LABELS[value] ?? value;
}

const TONES: Record<string, StatusTone> = {
  active: "success",
  open: "success",
  planned: "info",
  scheduled: "info",
  published: "success",
  draft: "info",
  inactive: "warning",
  closed: "warning",
  modified: "warning",
  cancelled: "danger",
  archived: "neutral",
};

const PRIORITY_TONES: Record<string, StatusTone> = {
  low: "neutral",
  normal: "info",
  high: "warning",
  urgent: "danger",
};

/** التسمية العربية لأي حالة أكاديمية، مع بديل آمن. */
export function academicStatusLabel(status: string): string {
  return (
    RECORD_STATUS_LABELS[status] ??
    COHORT_STATUS_LABELS[status] ??
    PERIOD_STATUS_LABELS[status] ??
    SCHEDULE_STATUS_LABELS[status] ??
    ANNOUNCEMENT_STATUS_LABELS[status] ??
    RESOURCE_STATUS_LABELS[status] ??
    status
  );
}

/** اللون (tone) لأي حالة أكاديمية. */
export function academicStatusTone(status: string): StatusTone {
  return TONES[status] ?? "neutral";
}

/** اللون (tone) لأولوية الإعلان. */
export function announcementPriorityTone(value: string): StatusTone {
  return PRIORITY_TONES[value] ?? "neutral";
}
