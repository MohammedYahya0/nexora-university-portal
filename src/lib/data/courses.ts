/**
 * طبقة قراءة المقررات والطرح الأكاديمي — المرحلة الرابعة (المرحلة الفرعية C).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions)، مثل
 * `@/lib/data/academic`. RLS في PostgreSQL هو المصدر الموثوق للعزل بين
 * الجامعات والكليات، والقراءات هنا تعيد ما تسمح به السياسات فقط.
 *
 * تُقرأ الجداول الثلاثة مرة واحدة (`loadCoursesSnapshot`)، وتُبنى النماذج في
 * الذاكرة مع ربط أسماء الآباء من لقطة الهيكل الأكاديمي (`AcademicSnapshot`).
 */

import {
  getAcademicClient,
  type AcademicSnapshot,
  type TypedClient,
} from "@/lib/data/academic";
import type { Database } from "@/types/database";
import type {
  AcademicCourse,
  AcademicCourseLink,
  AcademicCourseOffering,
  CoursesOverview,
} from "@/types/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة جداول المقررات والربط والطرح (صفوف خام كما تعيدها RLS). */
export interface CoursesSnapshot {
  courses: Row<"courses">[];
  links: Row<"course_major_levels">[];
  offerings: Row<"course_offerings">[];
}

/**
 * يقرأ جداول المقررات والربط والطرح المتاحة للمستخدم وفق RLS.
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadCoursesSnapshot(
  client?: TypedClient,
): Promise<CoursesSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [courses, links, offerings] = await Promise.all([
    db.from("courses").select("*").order("name_ar"),
    db.from("course_major_levels").select("*"),
    db.from("course_offerings").select("*"),
  ]);

  const failures: Array<[string, string]> = [
    ["courses", courses.error?.message ?? ""],
    ["course_major_levels", links.error?.message ?? ""],
    ["course_offerings", offerings.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[courses] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    courses: courses.data ?? [],
    links: links.data ?? [],
    offerings: offerings.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

/** خريطة معرّف → اسم لجدول مرجعي. */
function nameMap(rows: Array<{ id: string; name: string }>): Map<string, string> {
  return new Map(rows.map((row) => [row.id, row.name]));
}

export function mapCourses(
  snapshot: CoursesSnapshot,
  academic: AcademicSnapshot,
): AcademicCourse[] {
  const universities = nameMap(academic.universities);
  const colleges = nameMap(academic.colleges);
  return snapshot.courses.map((row) => ({
    id: row.id,
    universityId: row.university_id,
    universityName: universities.get(row.university_id) ?? "—",
    collegeId: row.college_id,
    collegeName: row.college_id ? (colleges.get(row.college_id) ?? "—") : null,
    code: row.code,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    description: row.description,
    creditHours: row.credit_hours,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function mapCourseLinks(
  snapshot: CoursesSnapshot,
  academic: AcademicSnapshot,
): AcademicCourseLink[] {
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  return snapshot.links.map((row) => ({
    id: row.id,
    courseId: row.course_id,
    majorId: row.major_id,
    majorName: majors.get(row.major_id) ?? "—",
    levelId: row.level_id,
    levelName: row.level_id ? (levels.get(row.level_id) ?? "—") : null,
    createdAt: row.created_at,
  }));
}

export function mapCourseOfferings(
  snapshot: CoursesSnapshot,
  academic: AcademicSnapshot,
): AcademicCourseOffering[] {
  const universities = nameMap(academic.universities);
  const colleges = nameMap(academic.colleges);
  const majors = nameMap(academic.majors);
  const levels = nameMap(academic.levels);
  const cohorts = nameMap(academic.cohorts);
  const sections = new Map(academic.sections.map((row) => [row.id, row.code]));
  const years = new Map(academic.academicYears.map((row) => [row.id, row.label]));
  const semesters = new Map(academic.semesters.map((row) => [row.id, row.label]));
  const courses = new Map(
    snapshot.courses.map((row) => [row.id, { code: row.code, name: row.name_ar }]),
  );

  return snapshot.offerings.map((row) => {
    const course = courses.get(row.course_id);
    return {
      id: row.id,
      courseId: row.course_id,
      courseCode: course?.code ?? "—",
      courseName: course?.name ?? "—",
      universityId: row.university_id,
      universityName: universities.get(row.university_id) ?? "—",
      collegeId: row.college_id,
      collegeName: colleges.get(row.college_id) ?? "—",
      majorId: row.major_id,
      majorName: majors.get(row.major_id) ?? "—",
      levelId: row.level_id,
      levelName: levels.get(row.level_id) ?? "—",
      cohortId: row.cohort_id,
      cohortName: row.cohort_id ? (cohorts.get(row.cohort_id) ?? "—") : null,
      sectionId: row.section_id,
      sectionCode: row.section_id ? (sections.get(row.section_id) ?? "—") : null,
      academicYearId: row.academic_year_id,
      academicYearLabel: years.get(row.academic_year_id) ?? "—",
      semesterId: row.semester_id,
      semesterLabel: semesters.get(row.semester_id) ?? "—",
      instructorName: row.instructor_name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** أعداد المقررات والطرح (لإحصاءات لوحة الإدارة). */
export function overviewFromCourses(snapshot: CoursesSnapshot): CoursesOverview {
  return {
    courses: snapshot.courses.length,
    offerings: snapshot.offerings.length,
  };
}
