/**
 * طبقة قراءة التقويم الأكاديمي والجدول الموحّد — المرحلة الرابعة (المرحلة الفرعية G).
 *
 * ⚠️ للاستخدام على **الخادم فقط**. RLS هو المصدر الموثوق: حدث التقويم لا يظهر
 * إلا إذا كان منشوراً وضمن نطاق المشاهد، أو كان المشاهد يملك `calendar.manage`
 * ونطاقه يتقاطع مع نطاق الحدث (`020`).
 *
 * **لا ازدواجية في الحقيقة:** جدول `academic_calendar_events` لا يكرّر مواعيد
 * الاختبارات. الدمج في `buildCalendarEntries` يقرأ الاختبارات من مصدرها
 * (`exams`) ويُنتج مدخلاً للعرض فقط، لا صفاً جديداً في قاعدة البيانات.
 */

import {
  getAcademicClient,
  type AcademicSnapshot,
  type TypedClient,
} from "@/lib/data/academic";
import type {
  AcademicCalendarEvent,
  AcademicExam,
  CalendarEntry,
  CalendarOverview,
} from "@/types/academic";
import type { Database } from "@/types/database";
import { calendarEventTypeLabel, examTypeLabel } from "@/lib/status-labels";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة أحداث التقويم + ملفات المنشئين المقروءة. */
export interface CalendarSnapshot {
  events: Row<"academic_calendar_events">[];
  /** قراءة مقيّدة بـRLS لبناء اسم المنشئ؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

/** يقرأ أحداث التقويم المتاحة للمستخدم وفق RLS. `null` = بيئة غير مهيأة. */
export async function loadCalendarSnapshot(
  client?: TypedClient,
): Promise<CalendarSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [events, profiles] = await Promise.all([
    db.from("academic_calendar_events").select("*").order("starts_at"),
    db.from("profiles").select("id, full_name"),
  ]);

  for (const [table, message] of [
    ["academic_calendar_events", events.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
  ]) {
    if (message.length > 0) console.error(`[calendar] تعذّر قراءة الجدول ${table}: ${message}`);
  }

  return {
    events: events.data ?? [],
    profiles: profiles.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

function nameMap(rows: Array<{ id: string; name: string }>): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name]));
}

/** وصف عربي مركّب لنطاق الحدث. */
function eventScope(row: Row<"academic_calendar_events">, academic: AcademicSnapshot): string {
  const colleges = nameMap(academic.colleges);
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  const cohorts = nameMap(academic.cohorts);
  const segments: string[] = [];
  if (row.college_id) segments.push(`كلية ${colleges.get(row.college_id) ?? "—"}`);
  if (row.major_id) segments.push(`تخصص ${majors.get(row.major_id) ?? "—"}`);
  if (row.level_id) segments.push(`مستوى ${levels.get(row.level_id) ?? "—"}`);
  if (row.cohort_id) segments.push(`دفعة ${cohorts.get(row.cohort_id) ?? "—"}`);
  return segments.length === 0 ? "عموم الجامعة" : segments.join(" — ");
}

export function mapCalendarEvents(
  snapshot: CalendarSnapshot,
  academic: AcademicSnapshot,
): AcademicCalendarEvent[] {
  const universities = nameMap(academic.universities);
  const years = new Map(academic.academicYears.map((row) => [row.id, row.label]));
  const semesters = new Map(academic.semesters.map((row) => [row.id, row.label]));
  const colleges = nameMap(academic.colleges);
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  const cohorts = nameMap(academic.cohorts);
  const names = new Map(snapshot.profiles.map((row) => [row.id, row.full_name]));

  return snapshot.events.map((row) => ({
    id: row.id,
    universityId: row.university_id,
    universityName: universities.get(row.university_id) ?? "—",
    academicYearId: row.academic_year_id,
    academicYearLabel: row.academic_year_id ? (years.get(row.academic_year_id) ?? "—") : null,
    semesterId: row.semester_id,
    semesterLabel: row.semester_id ? (semesters.get(row.semester_id) ?? "—") : null,
    collegeId: row.college_id,
    collegeName: row.college_id ? (colleges.get(row.college_id) ?? "—") : null,
    majorId: row.major_id,
    majorName: row.major_id ? (majors.get(row.major_id) ?? "—") : null,
    levelId: row.level_id,
    levelName: row.level_id ? (levels.get(row.level_id) ?? "—") : null,
    cohortId: row.cohort_id,
    cohortName: row.cohort_id ? (cohorts.get(row.cohort_id) ?? "—") : null,
    scopeSummary: eventScope(row, academic),
    title: row.title,
    description: row.description,
    eventType: row.event_type,
    typeLabel: calendarEventTypeLabel(row.event_type),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    status: row.status,
    publishedAt: row.published_at,
    createdByName: row.created_by ? (names.get(row.created_by) ?? null) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/** أعداد أحداث التقويم، مع عدّ «القادمة» بالنسبة لتاريخ معياري. */
export function overviewFromCalendar(
  rows: AcademicCalendarEvent[],
  today: string = new Date().toISOString().slice(0, 10),
): CalendarOverview {
  let published = 0;
  let drafts = 0;
  let upcoming = 0;
  for (const row of rows) {
    if (row.status === "published") published += 1;
    if (row.status === "draft") drafts += 1;
    if (row.startsAt.slice(0, 10) >= today) upcoming += 1;
  }
  return { total: rows.length, published, drafts, upcoming };
}

/* ============================ الجدول الموحّد (عرض فقط) ============================ */

/** موعد الاختبار بصيغة ISO قابلة للمقارنة مع `timestamptz`. */
function examInstant(exam: AcademicExam): string {
  return `${exam.examDate}T${exam.startTime ?? "00:00:00"}Z`;
}

/**
 * يدمج أحداث التقويم المنشورة مع الاختبارات المجدولة في جدول عرض واحد.
 *
 * - الأحداث: **المنشورة فقط** افتراضياً (ما يراه الطالب وفق RLS).
 *   يمكن تمرير `includeDrafts` لعرض المسودات في لوحة الإدارة.
 * - الاختبارات: **المجدولة فقط**، وتُقرأ من مصدرها `exams` (لا صفوف تقويم مكرّرة).
 */
export function buildCalendarEntries(
  events: AcademicCalendarEvent[],
  exams: AcademicExam[],
  options: { includeDrafts?: boolean } = {},
): CalendarEntry[] {
  const fromEvents: CalendarEntry[] = events
    .filter((event) => options.includeDrafts || event.status === "published")
    .map((event) => ({
      id: `event:${event.id}`,
      source: "event" as const,
      title: event.title,
      description: event.description,
      eventType: event.eventType,
      typeLabel: event.typeLabel,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      allDay: event.allDay,
      scopeSummary: event.scopeSummary,
    }));

  const fromExams: CalendarEntry[] = exams
    .filter((exam) => exam.status === "scheduled")
    .map((exam) => ({
      id: `exam:${exam.id}`,
      source: "exam" as const,
      title: exam.title ?? `اختبار ${exam.typeLabel}`,
      description: [exam.courseName, exam.courseCode].filter(Boolean).join(" — "),
      eventType: `exam:${exam.examType}`,
      typeLabel: `اختبار ${examTypeLabel(exam.examType)}`,
      startsAt: examInstant(exam),
      endsAt: null,
      allDay: false,
      scopeSummary: exam.offeringLabel,
    }));

  return [...fromEvents, ...fromExams].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** المدخلات القادمة من تاريخ معياري (YYYY-MM-DD) فصاعداً. */
export function upcomingCalendarEntries(
  entries: CalendarEntry[],
  today: string = new Date().toISOString().slice(0, 10),
): CalendarEntry[] {
  return entries.filter((entry) => entry.startsAt.slice(0, 10) >= today);
}
