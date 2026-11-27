/**
 * التقويم الأكاديمي التجريبي — الفصل الدراسي الأول 2026/2027.
 */

import type { AcademicEvent, AcademicEventType } from "@/types";

export const academicEvents: AcademicEvent[] = [
  {
    id: "evt-01",
    title: "بداية الفصل الدراسي الأول",
    description: "انطلاق المحاضرات وفق الجدول المعلن.",
    start: "2026-09-13",
    type: "lecture",
  },
  {
    id: "evt-02",
    title: "آخر موعد لتأكيد التسجيل",
    description: "إغلاق باب تعديل المقررات للفصل الدراسي الأول.",
    start: "2026-09-24",
    type: "registration",
  },
  {
    id: "evt-03",
    title: "بدء الاختبارات النصفية",
    description: "انطلاق الاختبارات النصفية لجميع المقررات.",
    start: "2026-11-15",
    end: "2026-11-26",
    type: "exam",
  },
  {
    id: "evt-04",
    title: "العيد الوطني",
    description: "إجازة رسمية — تتوقف الدراسة.",
    start: "2026-11-30",
    type: "holiday",
  },
  {
    id: "evt-05",
    title: "آخر موعد لسداد الرسوم",
    description: "إغلاق فترة سداد الرسوم الدراسية للفصل الحالي.",
    start: "2026-12-05",
    type: "deadline",
  },
  {
    id: "evt-06",
    title: "نهاية المحاضرات",
    description: "آخر يوم محاضرات قبل فترة الاختبارات النهائية.",
    start: "2026-12-10",
    type: "lecture",
  },
  {
    id: "evt-07",
    title: "الاختبارات النهائية",
    description: "فترة الاختبارات النهائية لجميع المقررات.",
    start: "2026-12-19",
    end: "2026-12-31",
    type: "exam",
  },
  {
    id: "evt-08",
    title: "إعلان النتائج",
    description: "نشر نتائج الفصل الدراسي الأول.",
    start: "2027-01-15",
    type: "deadline",
  },
];

export const academicEventTypeLabels: Record<AcademicEventType, string> = {
  registration: "تسجيل",
  holiday: "إجازة",
  exam: "اختبار",
  lecture: "دراسة",
  deadline: "موعد نهائي",
};

export const sortedAcademicEvents: AcademicEvent[] = [...academicEvents].sort((a, b) =>
  a.start.localeCompare(b.start),
);
