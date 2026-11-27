/**
 * طبقة قراءة الهيكل الأكاديمي — المرحلة الثالثة.
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions).
 * تعتمد على `@/lib/supabase/server` (يقرأ كوكيز الجلسة)، ولا يجوز استيرادها
 * في مكوّن عميل. يمكن استيراد **أنواع** النماذج من `@/types/academic` بأمان.
 *
 * المبدأ:
 * - RLS في PostgreSQL هو المصدر الموثوق للعزل بين الجامعات والكليات.
 * - تُقرأ الجداول التسعة مرة واحدة (`loadAcademicSnapshot`) ثم تُبنى النماذج
 *   في الذاكرة مع ربط أسماء الآباء (بدل استعلامات متداخلة معقّدة).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database";
import type {
  AcademicCohort,
  AcademicCollege,
  AcademicDepartment,
  AcademicLevel,
  AcademicMajor,
  AcademicOverview,
  AcademicSection,
  AcademicSemester,
  AcademicUniversity,
  AcademicYear,
} from "@/types/academic";

/** عميل Supabase مُنمّط بمخطط قاعدة البيانات. */
export type TypedClient = SupabaseClient<Database>;

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة كاملة لجداول الهيكل الأكاديمي (صفوف خام كما تعيدها RLS). */
export interface AcademicSnapshot {
  universities: Row<"universities">[];
  colleges: Row<"colleges">[];
  departments: Row<"departments">[];
  majors: Row<"majors">[];
  levels: Row<"levels">[];
  cohorts: Row<"cohorts">[];
  sections: Row<"sections">[];
  academicYears: Row<"academic_years">[];
  semesters: Row<"semesters">[];
}

/** يعيد عميلاً مُنمّطاً أو `null` إن لم تُهيّأ متغيرات البيئة. */
export async function getAcademicClient(): Promise<TypedClient | null> {
  const client = await createClient();
  return (client as TypedClient | null) ?? null;
}

/**
 * يقرأ كل جداول الهيكل الأكاديمي المتاحة للمستخدم وفق RLS.
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadAcademicSnapshot(
  client?: TypedClient,
): Promise<AcademicSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [
    universities,
    colleges,
    departments,
    majors,
    levels,
    cohorts,
    sections,
    academicYears,
    semesters,
  ] = await Promise.all([
    db.from("universities").select("*").order("name"),
    db.from("colleges").select("*").order("name"),
    db.from("departments").select("*").order("name"),
    db.from("majors").select("*").order("name"),
    db.from("levels").select("*").order("ordinal"),
    db.from("cohorts").select("*").order("name"),
    db.from("sections").select("*").order("code"),
    db.from("academic_years").select("*").order("start_date", { ascending: false }),
    db.from("semesters").select("*").order("start_date", { ascending: false }),
  ]);

  // نُسجّل الأخطاء بصيغة عامة (بلا أسرار) ونعيد ما توفّر؛ الجداول الفارغة حالة
  // صحيحة (RLS قد تُخفي صفوفاً خارج النطاق).
  const failures: Array<[string, string]> = [
    ["universities", universities.error?.message ?? ""],
    ["colleges", colleges.error?.message ?? ""],
    ["departments", departments.error?.message ?? ""],
    ["majors", majors.error?.message ?? ""],
    ["levels", levels.error?.message ?? ""],
    ["cohorts", cohorts.error?.message ?? ""],
    ["sections", sections.error?.message ?? ""],
    ["academic_years", academicYears.error?.message ?? ""],
    ["semesters", semesters.error?.message ?? ""],
  ];
  const problems = failures.filter(([, message]) => message.length > 0);

  for (const [table, message] of problems) {
    console.error(`[academic] تعذّر قراءة الجدول ${table}: ${message}`);
  }

  return {
    universities: universities.data ?? [],
    colleges: colleges.data ?? [],
    departments: departments.data ?? [],
    majors: majors.data ?? [],
    levels: levels.data ?? [],
    cohorts: cohorts.data ?? [],
    sections: sections.data ?? [],
    academicYears: academicYears.data ?? [],
    semesters: semesters.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

/** خريطة معرّف → اسم لجدول مرجعي. */
function nameMap(rows: Array<{ id: string; name: string }>): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name]));
}

export function mapUniversities(snapshot: AcademicSnapshot): AcademicUniversity[] {
  return snapshot.universities.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapColleges(snapshot: AcademicSnapshot): AcademicCollege[] {
  const universities = nameMap(snapshot.universities);
  return snapshot.colleges.map((row) => ({
    id: row.id,
    universityId: row.university_id,
    universityName: universities.get(row.university_id) ?? "—",
    name: row.name,
    code: row.code,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapDepartments(snapshot: AcademicSnapshot): AcademicDepartment[] {
  const colleges = nameMap(snapshot.colleges);
  return snapshot.departments.map((row) => ({
    id: row.id,
    collegeId: row.college_id,
    collegeName: colleges.get(row.college_id) ?? "—",
    name: row.name,
    code: row.code,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapMajors(snapshot: AcademicSnapshot): AcademicMajor[] {
  const colleges = nameMap(snapshot.colleges);
  const departments = nameMap(snapshot.departments);
  return snapshot.majors.map((row) => ({
    id: row.id,
    collegeId: row.college_id,
    collegeName: colleges.get(row.college_id) ?? "—",
    departmentId: row.department_id,
    departmentName: row.department_id
      ? (departments.get(row.department_id) ?? "—")
      : null,
    name: row.name,
    code: row.code,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapLevels(snapshot: AcademicSnapshot): AcademicLevel[] {
  const majors = nameMap(snapshot.majors);
  const colleges = nameMap(snapshot.colleges);
  const collegeByMajor = new Map(
    snapshot.majors.map((row) => [row.id, row.college_id]),
  );
  return snapshot.levels.map((row) => {
    const collegeId = collegeByMajor.get(row.major_id);
    return {
      id: row.id,
      majorId: row.major_id,
      majorName: majors.get(row.major_id) ?? "—",
      collegeName: collegeId ? (colleges.get(collegeId) ?? "—") : "—",
      ordinal: row.ordinal,
      name: row.name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function mapCohorts(snapshot: AcademicSnapshot): AcademicCohort[] {
  const levels = nameMap(snapshot.levels);
  const majors = nameMap(snapshot.majors);
  const majorByLevel = new Map(
    snapshot.levels.map((row) => [row.id, row.major_id]),
  );
  return snapshot.cohorts.map((row) => {
    const majorId = majorByLevel.get(row.level_id);
    return {
      id: row.id,
      levelId: row.level_id,
      levelName: levels.get(row.level_id) ?? "—",
      majorName: majorId ? (majors.get(majorId) ?? "—") : "—",
      name: row.name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function mapSections(snapshot: AcademicSnapshot): AcademicSection[] {
  const cohorts = nameMap(snapshot.cohorts);
  const levels = nameMap(snapshot.levels);
  const levelByCohort = new Map(
    snapshot.cohorts.map((row) => [row.id, row.level_id]),
  );
  return snapshot.sections.map((row) => {
    const levelId = levelByCohort.get(row.cohort_id);
    return {
      id: row.id,
      cohortId: row.cohort_id,
      cohortName: cohorts.get(row.cohort_id) ?? "—",
      levelName: levelId ? (levels.get(levelId) ?? "—") : "—",
      code: row.code,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

export function mapAcademicYears(snapshot: AcademicSnapshot): AcademicYear[] {
  const universities = nameMap(snapshot.universities);
  return snapshot.academicYears.map((row) => ({
    id: row.id,
    universityId: row.university_id,
    universityName: universities.get(row.university_id) ?? "—",
    label: row.label,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapSemesters(snapshot: AcademicSnapshot): AcademicSemester[] {
  const years = new Map(
    snapshot.academicYears.map((row) => [row.id, row.label]),
  );
  return snapshot.semesters.map((row) => ({
    id: row.id,
    academicYearId: row.academic_year_id,
    academicYearLabel: years.get(row.academic_year_id) ?? "—",
    label: row.label,
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

/** أعداد السجلات الفعلية لكل جدول في الهيكل الأكاديمي. */
export function overviewFrom(snapshot: AcademicSnapshot): AcademicOverview {
  return {
    universities: snapshot.universities.length,
    colleges: snapshot.colleges.length,
    departments: snapshot.departments.length,
    majors: snapshot.majors.length,
    levels: snapshot.levels.length,
    cohorts: snapshot.cohorts.length,
    sections: snapshot.sections.length,
    academicYears: snapshot.academicYears.length,
    semesters: snapshot.semesters.length,
  };
}

/* ============================ سجل العمليات ============================ */

/** يحوّل كائناً عادياً إلى `Json` لتمريره إلى `write_audit_log`. */
export function asJson(value: Record<string, unknown>): Json {
  return value as unknown as Json;
}

export interface AuditInput {
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Json | null;
  newValues?: Json | null;
  universityId?: string | null;
}

/**
 * يسجّل عملية إدارية في `audit_logs` عبر RPC آمنة (`write_audit_log`).
 * المنفذ يُؤخذ من `auth.uid()` داخل القاعدة، ولا يُقبل من العميل.
 *
 * لا نُفشل العملية الأصلية إن تعذّر التسجيل (البيانات تغيّرت بالفعل)، لكن
 * نُسجّل خطأً عاماً على الخادم بلا أسرار.
 */
export async function writeAuditLog(
  client: TypedClient,
  input: AuditInput,
): Promise<void> {
  try {
    const { error } = await client.rpc("write_audit_log", {
      p_action: input.action,
      p_entity_type: input.entityType,
      p_entity_id: input.entityId,
      p_old_values: input.oldValues ?? null,
      p_new_values: input.newValues ?? null,
      p_university_id: input.universityId ?? null,
    });
    if (error) {
      console.error(`[audit] تعذّر تسجيل العملية ${input.action}: ${error.message}`);
    }
  } catch {
    console.error("[audit] خطأ غير متوقع أثناء تسجيل العملية.");
  }
}
