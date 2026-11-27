/**
 * طبقة قراءة الطلاب — المرحلة الثالثة (المهمة D).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions).
 * تعتمد على `@/lib/supabase/server` (يقرأ كوكيز الجلسة)، ولا يجوز استيرادها
 * في مكوّن عميل. يمكن استيراد **أنواع** النماذج من `@/types/students` بأمان.
 *
 * المبدأ:
 * - RLS في PostgreSQL هو المصدر الموثوق للعزل بين الجامعات والكليات.
 * - تُقرأ الجداول التسعة مرة واحدة (`loadStudentsSnapshot`) ثم تُبنى النماذج
 *   في الذاكرة مع ربط أسماء الآباء.
 * - لا نُظهر البريد الإلكتروني: فهو في `auth.users` (محجوب عن RLS)، والإضافة
 *   تتم بكتابة البريد ليُحلّ على الخادم فقط.
 */

import type { Database } from "@/types/database";
import type {
  StudentCohortOption,
  StudentEnrollmentView,
  StudentFormOptions,
  StudentLevelOption,
  StudentMajorOption,
  StudentOverview,
  StudentSectionOption,
  StudentView,
} from "@/types/students";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة كاملة للجداول اللازمة لبناء نماذج الطلاب (صفوف خام كما تعيدها RLS). */
export interface StudentsSnapshot {
  profiles: Row<"profiles">[];
  students: Row<"students">[];
  enrollments: Row<"student_enrollments">[];
  universities: Row<"universities">[];
  colleges: Row<"colleges">[];
  majors: Row<"majors">[];
  levels: Row<"levels">[];
  cohorts: Row<"cohorts">[];
  sections: Row<"sections">[];
}

/**
 * يقرأ كل الجداول المتاحة للمستخدم وفق RLS.
 * يعيد `null` إذا تعذّر إنشاء العميل (بيئة غير مهيأة).
 */
export async function loadStudentsSnapshot(
  client?: TypedClient,
): Promise<StudentsSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [
    profiles,
    students,
    enrollments,
    universities,
    colleges,
    majors,
    levels,
    cohorts,
    sections,
  ] = await Promise.all([
    db.from("profiles").select("*").order("full_name"),
    db.from("students").select("*"),
    db.from("student_enrollments").select("*").order("start_date", { ascending: false }),
    db.from("universities").select("*").order("name"),
    db.from("colleges").select("*").order("name"),
    db.from("majors").select("*").order("name"),
    db.from("levels").select("*").order("ordinal"),
    db.from("cohorts").select("*").order("name"),
    db.from("sections").select("*").order("code"),
  ]);

  const failures: Array<[string, string]> = [
    ["profiles", profiles.error?.message ?? ""],
    ["students", students.error?.message ?? ""],
    ["student_enrollments", enrollments.error?.message ?? ""],
    ["universities", universities.error?.message ?? ""],
    ["colleges", colleges.error?.message ?? ""],
    ["majors", majors.error?.message ?? ""],
    ["levels", levels.error?.message ?? ""],
    ["cohorts", cohorts.error?.message ?? ""],
    ["sections", sections.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[students] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    profiles: profiles.data ?? [],
    students: students.data ?? [],
    enrollments: enrollments.data ?? [],
    universities: universities.data ?? [],
    colleges: colleges.data ?? [],
    majors: majors.data ?? [],
    levels: levels.data ?? [],
    cohorts: cohorts.data ?? [],
    sections: sections.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

interface LookupMaps {
  universityById: Map<string, Row<"universities">>;
  collegeById: Map<string, Row<"colleges">>;
  majorById: Map<string, Row<"majors">>;
  levelById: Map<string, Row<"levels">>;
  cohortById: Map<string, Row<"cohorts">>;
  sectionById: Map<string, Row<"sections">>;
}

function buildMaps(snapshot: StudentsSnapshot): LookupMaps {
  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  return {
    universityById: byId(snapshot.universities),
    collegeById: byId(snapshot.colleges),
    majorById: byId(snapshot.majors),
    levelById: byId(snapshot.levels),
    cohortById: byId(snapshot.cohorts),
    sectionById: byId(snapshot.sections),
  };
}

function toEnrollmentView(
  row: Row<"student_enrollments">,
  maps: LookupMaps,
): StudentEnrollmentView {
  const major = maps.majorById.get(row.major_id);
  const college = major ? maps.collegeById.get(major.college_id) : undefined;
  const university = college ? maps.universityById.get(college.university_id) : undefined;
  const level = maps.levelById.get(row.level_id);
  const cohort = maps.cohortById.get(row.cohort_id);
  const section = row.section_id ? maps.sectionById.get(row.section_id) : undefined;

  return {
    id: row.id,
    majorId: row.major_id,
    majorName: major?.name ?? "—",
    levelId: row.level_id,
    levelName: level?.name ?? "—",
    cohortId: row.cohort_id,
    cohortName: cohort?.name ?? "—",
    sectionId: row.section_id,
    sectionCode: section?.code ?? null,
    collegeName: college?.name ?? "—",
    universityName: university?.name ?? "—",
    startDate: row.start_date,
    endDate: row.end_date,
    status: row.status,
    reason: row.reason,
    createdAt: row.created_at,
  };
}

/** يبني نماذج الطلاب من اللقطة، مع الانتساب السارٍ والسجل الكامل. */
export function mapStudents(snapshot: StudentsSnapshot): StudentView[] {
  const maps = buildMaps(snapshot);
  const profileById = new Map(snapshot.profiles.map((p) => [p.id, p]));

  const enrollmentsByStudent = new Map<string, Row<"student_enrollments">[]>();
  for (const row of snapshot.enrollments) {
    const list = enrollmentsByStudent.get(row.student_id) ?? [];
    list.push(row);
    enrollmentsByStudent.set(row.student_id, list);
  }

  return snapshot.students.map((student) => {
    const profile = profileById.get(student.id);
    const rows = enrollmentsByStudent.get(student.id) ?? [];
    const history = rows
      .map((row) => toEnrollmentView(row, maps))
      .sort((a, b) => {
        const byStart = b.startDate.localeCompare(a.startDate);
        return byStart !== 0 ? byStart : b.createdAt.localeCompare(a.createdAt);
      });
    const current = history.find((item) => item.status === "active") ?? null;

    return {
      id: student.id,
      fullName: profile?.full_name ?? "—",
      phone: profile?.phone ?? null,
      studentNumber: student.student_number,
      status: profile?.status ?? "active",
      createdAt: student.created_at,
      updatedAt: student.updated_at,
      current,
      history,
    };
  });
}

/** يبني خيارات النماذج المترابطة (تخصصات/مستويات/دفعات/شعب) من اللقطة. */
export function mapStudentFormOptions(snapshot: StudentsSnapshot): StudentFormOptions {
  const collegeById = new Map(snapshot.colleges.map((c) => [c.id, c]));
  const universityById = new Map(snapshot.universities.map((u) => [u.id, u]));

  const majors: StudentMajorOption[] = snapshot.majors.map((major) => {
    const college = collegeById.get(major.college_id);
    const university = college ? universityById.get(college.university_id) : undefined;
    return {
      id: major.id,
      name: major.name,
      collegeId: major.college_id,
      collegeName: college?.name ?? "—",
      universityId: university?.id ?? "",
      universityName: university?.name ?? "—",
    };
  });

  const levels: StudentLevelOption[] = snapshot.levels.map((level) => ({
    id: level.id,
    name: level.name,
    majorId: level.major_id,
  }));

  const cohorts: StudentCohortOption[] = snapshot.cohorts.map((cohort) => ({
    id: cohort.id,
    name: cohort.name,
    levelId: cohort.level_id,
  }));

  const sections: StudentSectionOption[] = snapshot.sections.map((section) => ({
    id: section.id,
    code: section.code,
    cohortId: section.cohort_id,
  }));

  return { majors, levels, cohorts, sections };
}

/** أعداد الطلاب الفعلية (للوحة الإدارة). */
export function overviewFromStudents(snapshot: StudentsSnapshot): StudentOverview {
  const students = mapStudents(snapshot);
  return {
    total: students.length,
    active: students.filter((student) => student.status === "active").length,
    withoutEnrollment: students.filter((student) => student.current === null).length,
  };
}

/** يعيد طالباً واحداً بمعرّفه، أو `null` إن لم يوجد أو كان خارج نطاق RLS. */
export function studentById(snapshot: StudentsSnapshot, id: string): StudentView | null {
  return mapStudents(snapshot).find((student) => student.id === id) ?? null;
}
