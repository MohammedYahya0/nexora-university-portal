/**
 * التحقق من مدخلات المقررات والطرح الأكاديمي.
 * مطابق لقيود CHECK/FK في `supabase/migrations/014_courses_and_offerings.sql`.
 *
 * كل القيم تصل من النموذج كنصوص، فتُطبَّع هنا إلى الشكل الذي يُرسَل للقاعدة.
 */

import {
  fail,
  isBoundedText,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";

/** يحوّل نص الساعات المعتمدة إلى رقم ضمن 0–30، أو `null` إن كان فارغاً. */
function parseCreditHours(
  value: unknown,
): { ok: true; value: number | null } | { ok: false } {
  if (value == null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false };
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 30) return { ok: false };
  return { ok: true, value: parsed };
}

/* ============================ المقررات ============================ */

export interface CourseInput {
  universityId: string;
  collegeId?: string | null;
  code: string;
  nameAr: string;
  nameEn?: string | null;
  description?: string | null;
  /** كنص من النموذج؛ يُطبَّع إلى رقم أو null. */
  creditHours?: string | null;
}

/** نسخة مُطبَّعة من مدخلات المقرر (جاهزة للبناء في الحمولة). */
export interface NormalizedCourseInput {
  universityId: string;
  collegeId: string | null;
  code: string;
  nameAr: string;
  nameEn: string | null;
  description: string | null;
  creditHours: number | null;
}

export function validateCourseInput(
  input: CourseInput,
): ValidationResult<NormalizedCourseInput> {
  const errors: FieldErrors<CourseInput> = {};
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  if (input.collegeId != null && input.collegeId !== "" && !isUuid(input.collegeId)) {
    errors.collegeId = "معرّف الكلية غير صالح.";
  }
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز المقرر مطلوب (حتى ٢٠ حرفاً).";
  if (!isBoundedText(input.nameAr, 2, 200)) {
    errors.nameAr = "اسم المقرر بالعربية مطلوب (٢–٢٠٠ حرف).";
  }
  if (input.nameEn != null && input.nameEn !== "" && !isBoundedText(input.nameEn, 2, 200)) {
    errors.nameEn = "الاسم بالإنجليزية يجب أن يكون ٢–٢٠٠ حرف.";
  }
  if (
    input.description != null &&
    input.description !== "" &&
    typeof input.description === "string" &&
    input.description.trim().length > 2000
  ) {
    errors.description = "الوصف يجب ألا يتجاوز ٢٠٠٠ حرف.";
  }
  const credit = parseCreditHours(input.creditHours);
  if (!credit.ok) errors.creditHours = "الساعات المعتمدة يجب أن تكون رقماً بين ٠ و٣٠.";

  if (Object.keys(errors).length > 0) return fail(errors);

  return ok({
    universityId: input.universityId,
    collegeId: trimOrNull(input.collegeId),
    code: input.code.trim(),
    nameAr: input.nameAr.trim(),
    nameEn: trimOrNull(input.nameEn),
    description: trimOrNull(input.description),
    creditHours: credit.ok ? credit.value : null,
  });
}

/* ============================ ربط المقرر بتخصص/مستوى ============================ */

export interface CourseLinkInput {
  courseId: string;
  majorId: string;
  levelId?: string | null;
}

export interface NormalizedCourseLinkInput {
  courseId: string;
  majorId: string;
  levelId: string | null;
}

export function validateCourseLinkInput(
  input: CourseLinkInput,
): ValidationResult<NormalizedCourseLinkInput> {
  const errors: FieldErrors<CourseLinkInput> = {};
  if (!isUuid(input.courseId)) errors.courseId = "المقرر مطلوب.";
  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (input.levelId != null && input.levelId !== "" && !isUuid(input.levelId)) {
    errors.levelId = "معرّف المستوى غير صالح.";
  }
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    courseId: input.courseId,
    majorId: input.majorId,
    levelId: trimOrNull(input.levelId),
  });
}

/* ============================ طرح المقرر ============================ */

export interface CourseOfferingInput {
  courseId: string;
  majorId: string;
  levelId: string;
  cohortId?: string | null;
  sectionId?: string | null;
  academicYearId: string;
  semesterId: string;
  instructorName?: string | null;
}

export interface NormalizedCourseOfferingInput {
  courseId: string;
  majorId: string;
  levelId: string;
  cohortId: string | null;
  sectionId: string | null;
  academicYearId: string;
  semesterId: string;
  instructorName: string | null;
}

export function validateCourseOfferingInput(
  input: CourseOfferingInput,
): ValidationResult<NormalizedCourseOfferingInput> {
  const errors: FieldErrors<CourseOfferingInput> = {};
  if (!isUuid(input.courseId)) errors.courseId = "المقرر مطلوب.";
  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (!isUuid(input.levelId)) errors.levelId = "المستوى مطلوب.";
  if (input.cohortId != null && input.cohortId !== "" && !isUuid(input.cohortId)) {
    errors.cohortId = "معرّف الدفعة غير صالح.";
  }
  if (input.sectionId != null && input.sectionId !== "" && !isUuid(input.sectionId)) {
    errors.sectionId = "معرّف الشعبة غير صالح.";
  }
  if (!isUuid(input.academicYearId)) errors.academicYearId = "السنة الأكاديمية مطلوبة.";
  if (!isUuid(input.semesterId)) errors.semesterId = "الفصل الدراسي مطلوب.";
  if (
    input.instructorName != null &&
    input.instructorName !== "" &&
    !isBoundedText(input.instructorName, 2, 150)
  ) {
    errors.instructorName = "اسم أستاذ المقرر يجب أن يكون ٢–١٥٠ حرف.";
  }
  if (Object.keys(errors).length > 0) return fail(errors);

  return ok({
    courseId: input.courseId,
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: trimOrNull(input.cohortId),
    sectionId: trimOrNull(input.sectionId),
    academicYearId: input.academicYearId,
    semesterId: input.semesterId,
    instructorName: trimOrNull(input.instructorName),
  });
}
