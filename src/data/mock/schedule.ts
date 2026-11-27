/**
 * الجدول الدراسي التجريبي — المستوى الرابع، تخصص علوم مالية ومصرفية.
 * الأيام: 0 = الأحد ... 4 = الخميس.
 */

import type { ScheduleSlot, SessionType } from "@/types";

function slot(
  id: string,
  day: number,
  start: string,
  end: string,
  courseId: string,
  hall: string,
  type: SessionType = "lecture",
): ScheduleSlot {
  return { id, day, start, end, courseId, hall, type };
}

export const scheduleSlots: ScheduleSlot[] = [
  // الأحد
  slot("sl-01", 0, "08:00", "09:30", "crs-fin401", "قاعة 201"),
  slot("sl-02", 0, "09:45", "11:15", "crs-acc401", "قاعة 105"),
  slot("sl-03", 0, "11:30", "13:00", "crs-eco401", "قاعة 202"),

  // الاثنين
  slot("sl-04", 1, "08:00", "09:30", "crs-fin402", "قاعة 203"),
  slot("sl-05", 1, "09:45", "11:15", "crs-sta401", "معمل الحاسب"),
  slot("sl-06", 1, "11:30", "13:00", "crs-fin403", "قاعة 201"),

  // الثلاثاء
  slot("sl-07", 2, "08:00", "09:30", "crs-bnk401", "قاعة 204"),
  slot("sl-08", 2, "09:45", "11:15", "crs-law401", "قاعة 106"),
  slot("sl-09", 2, "11:30", "13:00", "crs-fin401", "قاعة 201", "section"),

  // الأربعاء
  slot("sl-10", 3, "08:00", "09:30", "crs-fin403", "قاعة 201"),
  slot("sl-11", 3, "09:45", "11:15", "crs-acc401", "قاعة 105"),
  slot("sl-12", 3, "11:30", "13:00", "crs-eco401", "قاعة 202", "section"),

  // الخميس
  slot("sl-13", 4, "08:00", "09:30", "crs-fin402", "قاعة 203"),
  slot("sl-14", 4, "09:45", "11:15", "crs-bnk401", "قاعة 204"),
  slot("sl-15", 4, "11:30", "13:00", "crs-sta401", "معمل الحاسب", "lab"),
];

/** أيام الدراسة المعتمدة في العرض */
export const studyDays = [0, 1, 2, 3, 4] as const;

export function getSlotsForDay(day: number): ScheduleSlot[] {
  return scheduleSlots
    .filter((item) => item.day === day)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export const sessionTypeLabels: Record<SessionType, string> = {
  lecture: "محاضرة",
  section: "تمارين",
  lab: "معمل",
};
