/**
 * الاختبارات التجريبية — الفصل الدراسي الأول 2026/2027.
 */

import type { Exam, ExamStatus, ExamType } from "@/types";

function exam(
  id: string,
  courseId: string,
  title: string,
  type: ExamType,
  date: string,
  start: string,
  durationMinutes: number,
  hall: string,
  status: ExamStatus,
): Exam {
  return { id, courseId, title, type, date, start, durationMinutes, hall, status };
}

export const exams: Exam[] = [
  exam(
    "exm-01",
    "crs-sta401",
    "الاختبار العملي — الأساليب الكمية",
    "practical",
    "2026-11-15",
    "09:45",
    90,
    "معمل الحاسب",
    "today",
  ),
  exam(
    "exm-02",
    "crs-fin401",
    "الاختبار النصفي — الإدارة المالية المتقدمة",
    "midterm",
    "2026-11-18",
    "08:00",
    120,
    "قاعة 201",
    "upcoming",
  ),
  exam(
    "exm-03",
    "crs-acc401",
    "الاختبار النصفي — المحاسبة المتقدمة",
    "midterm",
    "2026-11-19",
    "09:45",
    120,
    "قاعة 105",
    "upcoming",
  ),
  exam(
    "exm-04",
    "crs-fin402",
    "الاختبار النصفي — إدارة المخاطر المصرفية",
    "midterm",
    "2026-11-22",
    "08:00",
    120,
    "قاعة 203",
    "upcoming",
  ),
  exam(
    "exm-05",
    "crs-bnk401",
    "اختبار قصير — عمليات المصارف الإسلامية",
    "quiz",
    "2026-11-24",
    "11:30",
    45,
    "قاعة 204",
    "upcoming",
  ),
  exam(
    "exm-06",
    "crs-eco401",
    "الاختبار النصفي — الاقتصاد الكلي المتقدم",
    "midterm",
    "2026-11-25",
    "08:00",
    120,
    "قاعة 202",
    "upcoming",
  ),
  exam(
    "exm-07",
    "crs-law401",
    "الاختبار النهائي — القانون التجاري والبنكي",
    "final",
    "2026-12-20",
    "09:00",
    180,
    "قاعة 106",
    "upcoming",
  ),
  exam(
    "exm-08",
    "crs-fin403",
    "اختبار قصير — التحليل المالي والاستثمار",
    "quiz",
    "2026-11-04",
    "11:30",
    45,
    "قاعة 201",
    "completed",
  ),
];

export const examTypeLabels: Record<ExamType, string> = {
  midterm: "نصفي",
  final: "نهائي",
  quiz: "قصير",
  practical: "عملي",
};

export const examStatusLabels: Record<ExamStatus, string> = {
  upcoming: "قادم",
  today: "اليوم",
  completed: "منتهي",
};

export const upcomingExams: Exam[] = exams
  .filter((item) => item.status !== "completed")
  .sort((a, b) => a.date.localeCompare(b.date));

export function getExam(id: string): Exam | undefined {
  return exams.find((item) => item.id === id);
}
