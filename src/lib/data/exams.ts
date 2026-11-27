/**
 * طبقة قراءة الاختبارات — المرحلة الرابعة (المرحلة الفرعية G).
 *
 * ⚠️ للاستخدام على **الخادم فقط**. RLS في PostgreSQL هو المصدر الموثوق للعزل:
 * الاختبار يُقرأ إمّا بنطاق الطرح (الإداري/المندوب) أو بانتساب الطالب،
 * وهذه الطبقة تعيد ما تسمح به السياسات فقط.
 *
 * الجمهور الأكاديمي للاختبار مُستنتَج من الطرح المرتبط (لا أبعاد مكرّرة)،
 * وكشف التعارض أدناه **تحذيري غير حاجز**: لا يمنع الحفظ ولا يفرض قاعدة أكاديمية.
 */

import { getAcademicClient, type TypedClient } from "@/lib/data/academic";
import type { AcademicCourseOffering } from "@/types/academic";
import type {
  AcademicExam,
  ExamConflict,
  ExamsOverview,
} from "@/types/academic";
import type { Database } from "@/types/database";
import { examTypeLabel } from "@/lib/status-labels";
import { offeringLabel } from "@/lib/data/schedules";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة صفوف الاختبارات + ملفات المنشئين المقروءة. */
export interface ExamsSnapshot {
  exams: Row<"exams">[];
  /** قراءة مقيّدة بـRLS لبناء اسم المنشئ؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

/** يقرأ الاختبارات المتاحة للمستخدم وفق RLS. `null` = بيئة غير مهيأة. */
export async function loadExamsSnapshot(
  client?: TypedClient,
): Promise<ExamsSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [exams, profiles] = await Promise.all([
    db.from("exams").select("*").order("exam_date").order("start_time"),
    db.from("profiles").select("id, full_name"),
  ]);

  for (const [table, message] of [
    ["exams", exams.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
  ]) {
    if (message.length > 0) console.error(`[exams] تعذّر قراءة الجدول ${table}: ${message}`);
  }

  return {
    exams: exams.data ?? [],
    profiles: profiles.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

export function mapExams(
  snapshot: ExamsSnapshot,
  offerings: AcademicCourseOffering[],
): AcademicExam[] {
  const byId = new Map(offerings.map((row) => [row.id, row]));
  const names = new Map(snapshot.profiles.map((row) => [row.id, row.full_name]));

  return snapshot.exams.map((row) => {
    const offering = byId.get(row.offering_id);
    return {
      id: row.id,
      offeringId: row.offering_id,
      offeringLabel: offering ? offeringLabel(offering) : "—",
      universityId: offering?.universityId ?? "",
      universityName: offering?.universityName ?? "—",
      courseId: offering?.courseId ?? "",
      courseCode: offering?.courseCode ?? "—",
      courseName: offering?.courseName ?? "—",
      examType: row.exam_type,
      title: row.title,
      typeLabel: examTypeLabel(row.exam_type),
      examDate: row.exam_date,
      startTime: row.start_time,
      endTime: row.end_time,
      durationMinutes: row.duration_minutes,
      location: row.location,
      status: row.status,
      notes: row.notes,
      createdByName: row.created_by ? (names.get(row.created_by) ?? null) : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** أعداد الاختبارات، مع عدّ «القادمة» بالنسبة لتاريخ معياري (YYYY-MM-DD). */
export function overviewFromExams(
  rows: AcademicExam[],
  today: string = new Date().toISOString().slice(0, 10),
): ExamsOverview {
  let scheduled = 0;
  let upcoming = 0;
  let cancelled = 0;
  for (const row of rows) {
    if (row.status === "scheduled") scheduled += 1;
    if (row.status === "cancelled") cancelled += 1;
    if (row.status === "scheduled" && row.examDate >= today) upcoming += 1;
  }
  return { total: rows.length, scheduled, upcoming, cancelled };
}

/** اختبارات «القادمة» للمشاهد: مجدولة وتاريخها اليوم أو لاحقاً، مرتّبة زمنياً. */
export function upcomingExams(
  rows: AcademicExam[],
  today: string = new Date().toISOString().slice(0, 10),
): AcademicExam[] {
  return rows
    .filter((row) => row.status === "scheduled" && row.examDate >= today)
    .sort((a, b) =>
      a.examDate.localeCompare(b.examDate) ||
      (a.startTime ?? "").localeCompare(b.startTime ?? ""),
    );
}

/* ============================ كشف التعارض (تحذيري) ============================ */

const IGNORED_STATUSES = new Set(["cancelled", "archived"]);

function overlaps(a: AcademicExam, b: AcademicExam): boolean {
  if (!a.startTime || !a.endTime || !b.startTime || !b.endTime) return false;
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

/**
 * تعارضات محتملة بين الاختبارات المقروءة.
 *
 * قاعدتان فقط، كلتاهما «مهمة» وغير مُلزِمة:
 * 1. اختباران للطرح نفسه في اليوم نفسه بوقت متداخل.
 * 2. اختباران في المكان نفسه بالجامعة نفسها في اليوم نفسه بوقت متداخل.
 *
 * تتجاهل الحالات الملغاة/المؤرشفة، ولا تفترض تعارضاً إن ناقص وقت أيٍّ منهما.
 * النتيجة **تحذير للعرض فقط**؛ لا تمنع 어떤 عملية حفظ.
 */
export function detectExamConflicts(rows: AcademicExam[]): ExamConflict[] {
  const active = rows.filter((row) => !IGNORED_STATUSES.has(row.status));
  const conflicts: ExamConflict[] = [];

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      if (!a || !b || a.examDate !== b.examDate || !overlaps(a, b)) continue;

      const reasons: string[] = [];
      if (a.offeringId === b.offeringId) reasons.push("نفس الطرح في اليوم نفسه بوقت متداخل");
      const placeA = a.location?.trim().toLowerCase();
      const placeB = b.location?.trim().toLowerCase();
      if (
        placeA &&
        placeA === placeB &&
        a.universityId &&
        a.universityId === b.universityId
      ) {
        reasons.push("نفس المكان في الجامعة نفسها باليوم نفسه بوقت متداخل");
      }
      if (reasons.length === 0) continue;
      conflicts.push({ firstId: a.id, secondId: b.id, reason: reasons.join("؛ ") });
    }
  }
  return conflicts;
}
