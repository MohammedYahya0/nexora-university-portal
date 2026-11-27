/**
 * خيارات الحالات الأكاديمية المشتركة (للتصفية والنماذج).
 */

import type { SelectOption } from "@/types";

/** خيار أب بسيط (معرّف + اسم) لبناء قوائم الاختيار والتصفية. */
export interface ParentOption {
  id: string;
  name: string;
}

/** حالات السجلات العامة (جامعة/كلية/قسم/تخصص/مستوى/شعبة). */
export const RECORD_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "نشط" },
  { value: "inactive", label: "معطّل" },
  { value: "archived", label: "مؤرشف" },
];

/** حالات الدفعات. */
export const COHORT_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "نشطة" },
  { value: "closed", label: "مغلقة" },
  { value: "archived", label: "مؤرشفة" },
];

/** حالات السنوات والفصول الدراسية. */
export const PERIOD_STATUS_OPTIONS: SelectOption[] = [
  { value: "planned", label: "مخطّط" },
  { value: "open", label: "مفتوح" },
  { value: "closed", label: "مغلق" },
  { value: "archived", label: "مؤرشف" },
];

/** أيام الأسبوع (0=الأحد … 6=السبت) — القيم نصية لأن النماذج نصية. */
export const DAY_OF_WEEK_OPTIONS: SelectOption[] = [
  { value: "0", label: "الأحد" },
  { value: "1", label: "الاثنين" },
  { value: "2", label: "الثلاثاء" },
  { value: "3", label: "الأربعاء" },
  { value: "4", label: "الخميس" },
  { value: "5", label: "الجمعة" },
  { value: "6", label: "السبت" },
];

/** أنواع الحصص. */
export const SESSION_TYPE_OPTIONS: SelectOption[] = [
  { value: "lecture", label: "محاضرة" },
  { value: "lab", label: "مختبر" },
  { value: "tutorial", label: "تمارين" },
  { value: "seminar", label: "ندوة" },
  { value: "other", label: "أخرى" },
];

/** حالات الحصص والمحاضرات. */
export const SCHEDULE_STATUS_OPTIONS: SelectOption[] = [
  { value: "scheduled", label: "مجدولة" },
  { value: "cancelled", label: "ملغاة" },
  { value: "modified", label: "معدّلة" },
  { value: "archived", label: "مؤرشفة" },
];

/** حالات الإعلانات. */
export const ANNOUNCEMENT_STATUS_OPTIONS: SelectOption[] = [
  { value: "draft", label: "مسودة" },
  { value: "published", label: "منشور" },
  { value: "archived", label: "مؤرشف" },
];

/** أولويات الإعلانات. */
export const ANNOUNCEMENT_PRIORITY_OPTIONS: SelectOption[] = [
  { value: "low", label: "منخفضة" },
  { value: "normal", label: "عادية" },
  { value: "high", label: "عالية" },
  { value: "urgent", label: "عاجلة" },
];

/** نطاقات جمهور الإعلان. */
export const ANNOUNCEMENT_AUDIENCE_OPTIONS: SelectOption[] = [
  { value: "university", label: "عموم الجامعة" },
  { value: "targeted", label: "موجّه (فئات محدّدة)" },
];

/** أنواع محتوى مواد المكتبة. */
export const RESOURCE_TYPE_OPTIONS: SelectOption[] = [
  { value: "lecture", label: "محاضرة" },
  { value: "summary", label: "ملخّص" },
  { value: "reference", label: "مرجع" },
  { value: "book", label: "كتاب" },
  { value: "assignment", label: "واجب" },
  { value: "sample", label: "نموذج" },
  { value: "other", label: "أخرى" },
];

/** حالات مواد المكتبة. */
export const RESOURCE_STATUS_OPTIONS: SelectOption[] = [
  { value: "active", label: "نشط" },
  { value: "archived", label: "مؤرشف" },
];

/** أنواع الاختبارات. */
export const EXAM_TYPE_OPTIONS: SelectOption[] = [
  { value: "midterm", label: "نصفي" },
  { value: "final", label: "نهائي" },
  { value: "quiz", label: "قصير" },
  { value: "practical", label: "عملي" },
  { value: "oral", label: "شفوي" },
  { value: "other", label: "أخرى" },
];

/** حالات الاختبارات. */
export const EXAM_STATUS_OPTIONS: SelectOption[] = [
  { value: "scheduled", label: "مجدولة" },
  { value: "cancelled", label: "ملغاة" },
  { value: "modified", label: "معدّلة" },
  { value: "archived", label: "مؤرشفة" },
];

/** أنواع أحداث التقويم الأكاديمي. */
export const CALENDAR_EVENT_TYPE_OPTIONS: SelectOption[] = [
  { value: "semester_start", label: "بداية الفصل" },
  { value: "semester_end", label: "نهاية الفصل" },
  { value: "holiday", label: "إجازة" },
  { value: "exam_period", label: "فترة اختبارات" },
  { value: "registration", label: "تسجيل" },
  { value: "event", label: "فعالية" },
  { value: "other", label: "أخرى" },
];

/** حالات أحداث التقويم (النشر إجراء منفصل بصلاحية `calendar.publish`). */
export const CALENDAR_EVENT_STATUS_OPTIONS: SelectOption[] = [
  { value: "draft", label: "مسودة" },
  { value: "published", label: "منشور" },
  { value: "archived", label: "مؤرشف" },
];
