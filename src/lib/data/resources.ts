/**
 * طبقة قراءة المكتبة الإلكترونية — المرحلة الرابعة (المرحلة الفرعية F).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions)، مثل
 * `@/lib/data/academic` و`@/lib/data/courses`. RLS في PostgreSQL هو المصدر
 * الموثوق للعزل، والقراءات هنا تعيد ما تسمح به السياسات فقط.
 *
 * تُقرأ جداول `resources` و`profiles` مرة واحدة (`loadResourcesSnapshot`)،
 * وتُبنى النماذج في الذاكرة مع ربط أسماء الآباء من لقطات الهيكل الأكاديمي
 * والمقررات/الطرح. لا يُبنى أي رابط عام للملف؛ التنزيل عبر signed URL على
 * الخادم (انظر `@/features/library/resource-actions`).
 */

import {
  getAcademicClient,
  type AcademicSnapshot,
  type TypedClient,
} from "@/lib/data/academic";
import { offeringLabel } from "@/lib/data/schedules";
import type { Database } from "@/types/database";
import type {
  AcademicCourse,
  AcademicCourseOffering,
  AcademicResource,
  ResourcesOverview,
} from "@/types/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة جداول المكتبة والملفات الشخصية المقروءة (صفوف خام). */
export interface ResourcesSnapshot {
  resources: Row<"resources">[];
  /** قراءة مقيّدة بـRLS لبناء اسم الرافع؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

/**
 * يقرأ مواد المكتبة المتاحة للمستخدم وفق RLS، مع قراءة `profiles` لبناء اسم
 * الرافع (تبقى "—" عند تعذّر قراءة الملف).
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadResourcesSnapshot(
  client?: TypedClient,
): Promise<ResourcesSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [resources, profiles] = await Promise.all([
    db.from("resources").select("*").order("created_at", { ascending: false }),
    db.from("profiles").select("id, full_name"),
  ]);

  const failures: Array<[string, string]> = [
    ["resources", resources.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[resources] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    resources: resources.data ?? [],
    profiles: profiles.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

/** خريطة معرّف → اسم لجدول مرجعي. */
function nameMap(rows: Array<{ id: string; name: string }>): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name]));
}

/** وصف عربي مركّب لنطاق المورد (من الأوسع إلى الأضيق). */
function scopeSummary(
  row: Row<"resources">,
  academic: AcademicSnapshot,
  offeringById: Map<string, AcademicCourseOffering>,
): string {
  if (row.offering_id) {
    const offering = offeringById.get(row.offering_id);
    return offering ? offeringLabel(offering) : "طرح غير متاح";
  }

  const colleges = nameMap(academic.colleges);
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  const cohorts = nameMap(academic.cohorts);
  const sections = new Map(academic.sections.map((item) => [item.id, item.code]));

  const parts: string[] = [];
  if (row.college_id) parts.push(`كلية ${colleges.get(row.college_id) ?? "—"}`);
  if (row.major_id) parts.push(`تخصص ${majors.get(row.major_id) ?? "—"}`);
  if (row.level_id) parts.push(`مستوى ${levels.get(row.level_id) ?? "—"}`);
  if (row.cohort_id) parts.push(`دفعة ${cohorts.get(row.cohort_id) ?? "—"}`);
  if (row.section_id) parts.push(`شعبة ${sections.get(row.section_id) ?? "—"}`);

  return parts.length > 0 ? parts.join(" — ") : "عموم الجامعة";
}

/** يبني نماذج مواد المكتبة من اللقطة + لقطات الهيكل والمقررات/الطرح. */
export function mapResources(
  snapshot: ResourcesSnapshot,
  academic: AcademicSnapshot,
  courses: AcademicCourse[],
  offerings: AcademicCourseOffering[],
): AcademicResource[] {
  const universities = nameMap(academic.universities);
  const colleges = nameMap(academic.colleges);
  const coursesById = new Map(courses.map((item) => [item.id, item]));
  const offeringById = new Map(offerings.map((item) => [item.id, item]));
  const names = new Map(snapshot.profiles.map((row) => [row.id, row.full_name]));

  return snapshot.resources.map((row) => {
    const course = row.course_id ? coursesById.get(row.course_id) : undefined;
    const offering = row.offering_id ? offeringById.get(row.offering_id) : undefined;
    return {
      id: row.id,
      universityId: row.university_id,
      universityName: universities.get(row.university_id) ?? "—",
      collegeId: row.college_id,
      collegeName: row.college_id ? (colleges.get(row.college_id) ?? "—") : null,
      courseId: row.course_id,
      courseName: course?.nameAr ?? offering?.courseName ?? null,
      courseCode: course?.code ?? offering?.courseCode ?? null,
      offeringId: row.offering_id,
      offeringLabel: offering ? offeringLabel(offering) : null,
      scopeSummary: scopeSummary(row, academic, offeringById),
      title: row.title,
      description: row.description,
      resourceType: row.resource_type,
      fileName: row.file_name,
      mimeType: row.mime_type,
      fileSize: row.file_size,
      status: row.status,
      uploadedByName: row.uploaded_by ? (names.get(row.uploaded_by) ?? null) : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** أعداد مواد المكتبة (لإحصاءات لوحة الإدارة). */
export function overviewFromResources(snapshot: ResourcesSnapshot): ResourcesOverview {
  let active = 0;
  let archived = 0;
  for (const row of snapshot.resources) {
    if (row.status === "archived") archived += 1;
    else active += 1;
  }
  return { total: snapshot.resources.length, active, archived };
}
