/**
 * أنواع العرض (View Models) لإدارة الطلاب — المرحلة الثالثة (المهمة D).
 *
 * هذه الأنواع **آمنة للعميل** (لا تستورد أي وحدة خادم). تُبنى في طبقة البيانات
 * `@/lib/data/students` من صفوف قاعدة البيانات (snake_case) إلى شكل camelCase
 * يستهلكه واجهة الإدارة.
 *
 * ملاحظة أمنية: لا يتضمّن النموذج البريد الإلكتروني؛ فالبريد مخزّن في
 * `auth.users` (محجوب عن RLS) ولا نعرضه للمستخدمين. الإضافة تتم بكتابة البريد
 * في النموذج ليُحلّ على الخادم فقط (لا يمكن للعميل تحديد `user_id`).
 */

/* ============================ الحالات ============================ */

/** حالة حساب الطالب (مرآة لـ`profiles.status`). */
export type StudentAccountStatus = "active" | "pending" | "suspended" | "disabled";

/** حالة الانتساب الأكاديمي (مرآة لـ`student_enrollments.status`). */
export type StudentEnrollmentStatus =
  | "active"
  | "ended"
  | "transferred"
  | "graduated"
  | "withdrawn";

/** حالات إغلاق الانتساب النهائية (النقل مساره `set_student_enrollment`). */
export type EnrollmentClosureStatus = "ended" | "graduated" | "withdrawn";

/* ============================ نتيجة الإجراء ============================ */

/** نتيجة إجراء خادم على الطلاب. */
export type StudentActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

/* ============================ نماذج العرض ============================ */

/** انتساب أكاديمي واحد (سجل تاريخي). */
export interface StudentEnrollmentView {
  id: string;
  majorId: string;
  majorName: string;
  levelId: string;
  levelName: string;
  cohortId: string;
  cohortName: string;
  sectionId: string | null;
  sectionCode: string | null;
  collegeName: string;
  universityName: string;
  startDate: string;
  endDate: string | null;
  status: StudentEnrollmentStatus;
  reason: string | null;
  createdAt: string;
}

/** طالب مع انتسابه السارٍ وسجله الأكاديمي الكامل. */
export interface StudentView {
  id: string;
  fullName: string;
  phone: string | null;
  studentNumber: string | null;
  status: StudentAccountStatus;
  createdAt: string;
  updatedAt: string;
  /** الانتساب السارٍ (واحد على الأكثر)، أو `null` إن لم يوجد. */
  current: StudentEnrollmentView | null;
  /** كل الانتسابات السابقة والحالية، مرتّبة من الأحدث. */
  history: StudentEnrollmentView[];
}

/** إحصاءات الطلاب الفعلية (للوحة الإدارة). */
export interface StudentOverview {
  total: number;
  active: number;
  withoutEnrollment: number;
}

/* ============================ خيارات النماذج ============================ */

/** خيار مرجعي مبسّط للقوائم المترابطة. */
export interface StudentOption {
  id: string;
  label: string;
}

/** تخصص مع نطاقه (لبناء القوائم المترابطة في نموذج الإضافة). */
export interface StudentMajorOption {
  id: string;
  name: string;
  collegeId: string;
  collegeName: string;
  universityId: string;
  universityName: string;
}

export interface StudentLevelOption {
  id: string;
  name: string;
  majorId: string;
}

export interface StudentCohortOption {
  id: string;
  name: string;
  levelId: string;
}

export interface StudentSectionOption {
  id: string;
  code: string;
  cohortId: string;
}

/** كل خيارات النماذج التي يحتاجها مدير الطلاب (تُبنى على الخادم). */
export interface StudentFormOptions {
  majors: StudentMajorOption[];
  levels: StudentLevelOption[];
  cohorts: StudentCohortOption[];
  sections: StudentSectionOption[];
}
