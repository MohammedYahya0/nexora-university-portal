/**
 * بيانات الهيكل الأكاديمي التجريبية.
 *
 * ⚠️ هذه بيانات تجريبية للعرض فقط، وليست حقائق مؤكدة.
 * الجامعة والكلية والتخصص والمستويات مأخوذة من المرجعية الرسمية للمشروع.
 * أما الأقسام والشعب فلم تُحسم في المرجعية، ولذلك تُركت **فارغة عمداً**
 * بدل اختراع أسماء غير مؤكدة.
 */

import type {
  Cohort,
  College,
  Department,
  Level,
  Major,
  Section,
  University,
} from "@/types";

/* ============================ الجامعات ============================ */

export const universities: University[] = [
  {
    id: "uni-saba",
    name: "جامعة إقليم سبأ",
    shortName: "إقليم سبأ",
    logoText: "إقليم سبأ",
  },
];

/* ============================ الكليات ============================ */

export const colleges: College[] = [
  {
    id: "col-admin-finance",
    universityId: "uni-saba",
    name: "كلية العلوم الإدارية والمالية",
    shortName: "العلوم الإدارية والمالية",
  },
];

/* ============================ الأقسام ============================ */

/**
 * فارغة عمداً: المرجعية نصّت على أن تفاصيل الأقسام والشعب لم تُحسم،
 * وطُلب صراحةً عدم اختراع أسماء لها.
 */
export const departments: Department[] = [];

/* ============================ التخصصات ============================ */

export const majors: Major[] = [
  {
    id: "maj-finance-banking",
    collegeId: "col-admin-finance",
    name: "علوم مالية ومصرفية",
    degree: "بكالوريوس",
  },
];

/* ============================ المستويات ============================ */

export const levels: Level[] = [
  { id: "lvl-1", name: "المستوى الأول", order: 1 },
  { id: "lvl-2", name: "المستوى الثاني", order: 2 },
  { id: "lvl-3", name: "المستوى الثالث", order: 3 },
  { id: "lvl-4", name: "المستوى الرابع", order: 4 },
];

/* ============================ الدفعات ============================ */

const ACADEMIC_YEAR = "2026/2027";

/** دفعة واحدة لكل مستوى في البداية، كما نصّت المرجعية. */
export const cohorts: Cohort[] = levels.map((level) => ({
  id: `coh-${level.id}`,
  levelId: level.id,
  name: `دفعة ${ACADEMIC_YEAR}`,
  academicYear: ACADEMIC_YEAR,
}));

/* ============================ الشعب ============================ */

/** فارغة عمداً للسبب نفسه الموضح في الأقسام. */
export const sections: Section[] = [];

/* ============================ دوال مساعدة ============================ */

export function getUniversity(id: string): University | undefined {
  return universities.find((item) => item.id === id);
}

export function getCollege(id: string): College | undefined {
  return colleges.find((item) => item.id === id);
}

export function getMajor(id: string): Major | undefined {
  return majors.find((item) => item.id === id);
}

export function getLevel(id: string): Level | undefined {
  return levels.find((item) => item.id === id);
}

export function getCohort(id: string): Cohort | undefined {
  return cohorts.find((item) => item.id === id);
}

export const academicYear = ACADEMIC_YEAR;
