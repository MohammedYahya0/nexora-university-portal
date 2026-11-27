/**
 * طبقة قراءة الجداول الأسبوعية والمحاضرات المؤرّخة — المرحلة الرابعة (المرحلة الفرعية D).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions)، مثل
 * `@/lib/data/academic` و`@/lib/data/courses`. RLS في PostgreSQL هو المصدر
 * الموثوق للعزل، والقراءات هنا تعيد ما تسمح به السياسات فقط.
 *
 * تُقرأ الجداول مرة واحدة (`loadSchedulesSnapshot`)، وتُبنى النماذج في الذاكرة مع
 * ربط بيانات الطرح (واسم الجامعة) من نماذج `AcademicCourseOffering`.
 */

import { getAcademicClient, type TypedClient } from "@/lib/data/academic";
import type { Database } from "@/types/database";
import type {
  AcademicCourseOffering,
  AcademicLecture,
  AcademicSchedule,
  SchedulesOverview,
} from "@/types/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة جدولَي الحصص والمحاضرات (صفوف خام كما تعيدها RLS). */
export interface SchedulesSnapshot {
  schedules: Row<"schedules">[];
  lectures: Row<"lectures">[];
}

/**
 * يقرأ جدولَي الحصص والمحاضرات المتاحين للمستخدم وفق RLS.
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadSchedulesSnapshot(
  client?: TypedClient,
): Promise<SchedulesSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [schedules, lectures] = await Promise.all([
    db.from("schedules").select("*").order("day_of_week").order("start_time"),
    db.from("lectures").select("*").order("lecture_date"),
  ]);

  const failures: Array<[string, string]> = [
    ["schedules", schedules.error?.message ?? ""],
    ["lectures", lectures.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[schedules] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    schedules: schedules.data ?? [],
    lectures: lectures.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

/** وصف مقروء للطرح (للعرض وفي قوائم الاختيار). */
export function offeringLabel(offering: AcademicCourseOffering): string {
  const placement = [offering.majorName, offering.levelName].filter(Boolean).join(" / ");
  const parts = [`${offering.courseName} (${offering.courseCode})`, placement];
  if (offering.cohortName) parts.push(offering.cohortName);
  if (offering.sectionCode) parts.push(`شعبة ${offering.sectionCode}`);
  parts.push(`${offering.academicYearLabel} · ${offering.semesterLabel}`);
  return parts.join(" — ");
}

function offeringIndex(
  offerings: AcademicCourseOffering[],
): Map<string, AcademicCourseOffering> {
  return new Map(offerings.map((offering) => [offering.id, offering]));
}

export function mapSchedules(
  snapshot: SchedulesSnapshot,
  offerings: AcademicCourseOffering[],
): AcademicSchedule[] {
  const byId = offeringIndex(offerings);
  return snapshot.schedules.map((row) => {
    const offering = byId.get(row.offering_id);
    return {
      id: row.id,
      offeringId: row.offering_id,
      offeringLabel: offering ? offeringLabel(offering) : "—",
      universityId: offering?.universityId ?? "",
      universityName: offering?.universityName ?? "—",
      dayOfWeek: row.day_of_week,
      startTime: row.start_time,
      endTime: row.end_time,
      room: row.room,
      sessionType: row.session_type,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function mapLectures(
  snapshot: SchedulesSnapshot,
  offerings: AcademicCourseOffering[],
): AcademicLecture[] {
  const byId = offeringIndex(offerings);
  return snapshot.lectures.map((row) => {
    const offering = byId.get(row.offering_id);
    return {
      id: row.id,
      offeringId: row.offering_id,
      offeringLabel: offering ? offeringLabel(offering) : "—",
      universityId: offering?.universityId ?? "",
      universityName: offering?.universityName ?? "—",
      scheduleId: row.schedule_id,
      lectureDate: row.lecture_date,
      startTime: row.start_time,
      endTime: row.end_time,
      room: row.room,
      topic: row.topic,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** أعداد الحصص والمحاضرات (لإحصاءات لوحة الإدارة). */
export function overviewFromSchedules(snapshot: SchedulesSnapshot): SchedulesOverview {
  return {
    schedules: snapshot.schedules.length,
    lectures: snapshot.lectures.length,
  };
}
