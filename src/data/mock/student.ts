/**
 * الطالب التجريبي وبياناته الأكاديمية.
 */

import type { Student } from "@/types";
import { academicYear, cohorts, levels, majors } from "./university";

/**
 * طالب تجريبي للعرض.
 * الاسم خيالي، والرقم الجامعي ورموز التسجيل كذلك.
 */
export const currentStudent: Student = {
  id: "stu-demo-001",
  fullName: "ريم عبدالله الشميري",
  email: "reem.alshamiri@example.edu",
  studentNumber: "2022-10457",
  universityId: "uni-saba",
  collegeId: "col-admin-finance",
  majorId: "maj-finance-banking",
  levelId: "lvl-4",
  cohortId: "coh-lvl-4",
  status: "active",
  enrolledAt: "2022-09-18",
};

export interface StudentAcademicProfile {
  universityName: string;
  collegeName: string;
  majorName: string;
  levelName: string;
  cohortName: string;
  academicYear: string;
  studentNumber: string;
  status: Student["status"];
}

export const studentAcademicProfile: StudentAcademicProfile = {
  universityName: "جامعة إقليم سبأ",
  collegeName: "كلية العلوم الإدارية والمالية",
  majorName: majors[0]?.name ?? "—",
  levelName: levels.find((item) => item.id === currentStudent.levelId)?.name ?? "—",
  cohortName: cohorts.find((item) => item.id === currentStudent.cohortId)?.name ?? "—",
  academicYear,
  studentNumber: currentStudent.studentNumber,
  status: currentStudent.status,
};

/** مؤشرات سريعة للوحة الطالب */
export const studentQuickStats = [
  { id: "qs-1", label: "المقررات المسجلة", value: "8", hint: "للفصل الحالي" },
  { id: "qs-2", label: "الساعات المعتمدة", value: "22", hint: "ساعة" },
  { id: "qs-3", label: "الحضور", value: "94%", hint: "نسبة تقديرية" },
  { id: "qs-4", label: "التقدير التراكمي", value: "88.4", hint: "من 100" },
];
