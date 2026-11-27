/**
 * طبقة قراءة الإعلانات والاستهداف — المرحلة الرابعة (المرحلة الفرعية E).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions)، مثل
 * `@/lib/data/academic` و`@/lib/data/courses`. RLS في PostgreSQL هو المصدر
 * الموثوق للعزل، والقراءات هنا تعيد ما تسمح به السياسات فقط.
 *
 * تُقرأ الجداول مرة واحدة (`loadAnnouncementsSnapshot`)، وتُبنى النماذج في
 * الذاكرة مع ربط أسماء الآباء من لقطة الهيكل الأكاديمي (`AcademicSnapshot`).
 * أسماء المنشئين تُقرأ من `profiles` بقراءة مقيّدة بـRLS، وتبقى "—" عند تعذّرها.
 */

import {
  getAcademicClient,
  type AcademicSnapshot,
  type TypedClient,
} from "@/lib/data/academic";
import type { Database } from "@/types/database";
import type {
  AcademicAnnouncement,
  AcademicAnnouncementAudience,
  AcademicAnnouncementTarget,
  AnnouncementsOverview,
} from "@/types/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة جداول الإعلانات والاستهداف والملفات الشخصية المقروءة (صفوف خام). */
export interface AnnouncementsSnapshot {
  announcements: Row<"announcements">[];
  targets: Row<"announcement_targets">[];
  /** قراءة مقيّدة بـRLS لبناء اسم المنشئ؛ قد تكون جزئية. */
  profiles: Array<{ id: string; full_name: string }>;
}

/**
 * يقرأ الإعلانات والاستهدافات المتاحة للمستخدم وفق RLS، مع قراءة `profiles`
 * لبناء اسم المنشئ (تبقى "—" عند تعذّر قراءة الملف).
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadAnnouncementsSnapshot(
  client?: TypedClient,
): Promise<AnnouncementsSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [announcements, targets, profiles] = await Promise.all([
    db.from("announcements").select("*").order("created_at", { ascending: false }),
    db.from("announcement_targets").select("*"),
    db.from("profiles").select("id, full_name"),
  ]);

  const failures: Array<[string, string]> = [
    ["announcements", announcements.error?.message ?? ""],
    ["announcement_targets", targets.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[announcements] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    announcements: announcements.data ?? [],
    targets: targets.data ?? [],
    profiles: profiles.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

/** خريطة معرّف → اسم لجدول مرجعي. */
function nameMap(rows: Array<{ id: string; name: string }>): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name]));
}

/** تسمية عربية مركّبة لصف استهداف (من الأوسع إلى الأضيق، والأخير هو الأضيق). */
function targetLabel(parts: {
  collegeName: string | null;
  departmentName: string | null;
  majorName: string | null;
  levelName: string | null;
  cohortName: string | null;
  sectionCode: string | null;
}): string {
  const segments: string[] = [];
  if (parts.collegeName) segments.push(`كلية ${parts.collegeName}`);
  if (parts.departmentName) segments.push(`قسم ${parts.departmentName}`);
  if (parts.majorName) segments.push(`تخصص ${parts.majorName}`);
  if (parts.levelName) segments.push(`مستوى ${parts.levelName}`);
  if (parts.cohortName) segments.push(`دفعة ${parts.cohortName}`);
  if (parts.sectionCode) segments.push(`شعبة ${parts.sectionCode}`);
  return segments.join(" — ");
}

/** يبني نماذج الاستهداف من اللقطة + لقطة الهيكل الأكاديمي. */
function buildTargetViews(
  snapshot: AnnouncementsSnapshot,
  academic: AcademicSnapshot,
): AcademicAnnouncementTarget[] {
  const colleges = nameMap(academic.colleges);
  const departments = nameMap(academic.departments);
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  const cohorts = nameMap(academic.cohorts);
  const sections = new Map(academic.sections.map((row) => [row.id, row.code]));

  return snapshot.targets.map((row) => {
    const view: AcademicAnnouncementTarget = {
      id: row.id,
      announcementId: row.announcement_id,
      universityId: row.university_id,
      collegeId: row.college_id,
      collegeName: row.college_id ? (colleges.get(row.college_id) ?? "—") : null,
      departmentId: row.department_id,
      departmentName: row.department_id ? (departments.get(row.department_id) ?? "—") : null,
      majorId: row.major_id,
      majorName: row.major_id ? (majors.get(row.major_id) ?? "—") : null,
      levelId: row.level_id,
      levelName: row.level_id ? (levels.get(row.level_id) ?? "—") : null,
      cohortId: row.cohort_id,
      cohortName: row.cohort_id ? (cohorts.get(row.cohort_id) ?? "—") : null,
      sectionId: row.section_id,
      sectionCode: row.section_id ? (sections.get(row.section_id) ?? "—") : null,
      label: "",
      createdAt: row.created_at,
    };
    view.label = targetLabel(view);
    return view;
  });
}

/** ملخّص الجمهور العربي لعرضه في القوائم. */
function audienceSummary(
  scope: AcademicAnnouncementAudience,
  targets: AcademicAnnouncementTarget[],
): string {
  if (scope === "university") return "عموم الجامعة";
  if (targets.length === 0) return "بلا جمهور محدد";
  if (targets.length === 1) return targets[0].label;
  return `${targets.length} فئات مستهدفة`;
}

export function mapAnnouncements(
  snapshot: AnnouncementsSnapshot,
  academic: AcademicSnapshot,
): AcademicAnnouncement[] {
  const universities = nameMap(academic.universities);
  const names = new Map(snapshot.profiles.map((row) => [row.id, row.full_name]));
  const byAnnouncement = new Map<string, AcademicAnnouncementTarget[]>();
  for (const target of buildTargetViews(snapshot, academic)) {
    const list = byAnnouncement.get(target.announcementId);
    if (list) list.push(target);
    else byAnnouncement.set(target.announcementId, [target]);
  }

  return snapshot.announcements.map((row) => {
    const targets = byAnnouncement.get(row.id) ?? [];
    return {
      id: row.id,
      universityId: row.university_id,
      universityName: universities.get(row.university_id) ?? "—",
      title: row.title,
      body: row.body,
      status: row.status,
      priority: row.priority,
      audienceScope: row.audience_scope,
      targetCount: targets.length,
      audienceSummary: audienceSummary(row.audience_scope, targets),
      publishedAt: row.published_at,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      createdByName: row.created_by ? (names.get(row.created_by) ?? null) : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function mapAnnouncementTargets(
  snapshot: AnnouncementsSnapshot,
  academic: AcademicSnapshot,
): AcademicAnnouncementTarget[] {
  return buildTargetViews(snapshot, academic);
}

/** أعداد الإعلانات (لإحصاءات لوحة الإدارة). */
export function overviewFromAnnouncements(
  snapshot: AnnouncementsSnapshot,
): AnnouncementsOverview {
  let published = 0;
  let drafts = 0;
  for (const row of snapshot.announcements) {
    if (row.status === "published") published += 1;
    else if (row.status === "draft") drafts += 1;
  }
  return { total: snapshot.announcements.length, published, drafts };
}
