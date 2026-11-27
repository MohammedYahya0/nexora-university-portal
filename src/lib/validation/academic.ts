/**
 * التحقق من مدخلات الهيكل الأكاديمي.
 * مطابق لقيود CHECK/FK في `supabase/migrations/002_academic_structure.sql`.
 */

import {
  fail,
  isBoundedText,
  isIsoDate,
  isOrderedRange,
  isPositiveInt,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";

/* ============================ الجامعات ============================ */

export interface UniversityInput {
  name: string;
  code: string;
}

export function validateUniversityInput(
  input: UniversityInput,
): ValidationResult<UniversityInput> {
  const errors: FieldErrors<UniversityInput> = {};
  if (!isBoundedText(input.name, 2, 150)) errors.name = "اسم الجامعة مطلوب (٢–١٥٠ حرفاً).";
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز الجامعة مطلوب (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ name: input.name.trim(), code: input.code.trim() });
}

/* ============================ الكليات ============================ */

export interface CollegeInput {
  universityId: string;
  name: string;
  code: string;
}

export function validateCollegeInput(
  input: CollegeInput,
): ValidationResult<CollegeInput> {
  const errors: FieldErrors<CollegeInput> = {};
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  if (!isBoundedText(input.name, 2, 150)) errors.name = "اسم الكلية مطلوب (٢–١٥٠ حرفاً).";
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز الكلية مطلوب (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, name: input.name.trim(), code: input.code.trim() });
}

/* ============================ الأقسام ============================ */

export interface DepartmentInput {
  collegeId: string;
  name: string;
  code: string;
}

export function validateDepartmentInput(
  input: DepartmentInput,
): ValidationResult<DepartmentInput> {
  const errors: FieldErrors<DepartmentInput> = {};
  if (!isUuid(input.collegeId)) errors.collegeId = "الكلية مطلوبة.";
  if (!isBoundedText(input.name, 2, 150)) errors.name = "اسم القسم مطلوب (٢–١٥٠ حرفاً).";
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز القسم مطلوب (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, name: input.name.trim(), code: input.code.trim() });
}

/* ============================ التخصصات ============================ */

export interface MajorInput {
  collegeId: string;
  departmentId?: string | null;
  name: string;
  code: string;
}

export function validateMajorInput(
  input: MajorInput,
): ValidationResult<MajorInput> {
  const errors: FieldErrors<MajorInput> = {};
  if (!isUuid(input.collegeId)) errors.collegeId = "الكلية مطلوبة.";
  if (input.departmentId != null && input.departmentId !== "" && !isUuid(input.departmentId)) {
    errors.departmentId = "معرّف القسم غير صالح.";
  }
  if (!isBoundedText(input.name, 2, 150)) errors.name = "اسم التخصص مطلوب (٢–١٥٠ حرفاً).";
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز التخصص مطلوب (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    collegeId: input.collegeId,
    departmentId: trimOrNull(input.departmentId),
    name: input.name.trim(),
    code: input.code.trim(),
  });
}

/* ============================ المستويات ============================ */

export interface LevelInput {
  majorId: string;
  ordinal: number;
  name: string;
}

export function validateLevelInput(input: LevelInput): ValidationResult<LevelInput> {
  const errors: FieldErrors<LevelInput> = {};
  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (!isPositiveInt(input.ordinal)) errors.ordinal = "ترتيب المستوى يجب أن يكون رقماً موجباً.";
  if (!isBoundedText(input.name, 1, 100)) errors.name = "اسم المستوى مطلوب (حتى ١٠٠ حرف).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, name: input.name.trim() });
}

/* ============================ الدفعات ============================ */

export interface CohortInput {
  levelId: string;
  name: string;
}

export function validateCohortInput(input: CohortInput): ValidationResult<CohortInput> {
  const errors: FieldErrors<CohortInput> = {};
  if (!isUuid(input.levelId)) errors.levelId = "المستوى مطلوب.";
  if (!isBoundedText(input.name, 1, 100)) errors.name = "اسم الدفعة مطلوب (حتى ١٠٠ حرف).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, name: input.name.trim() });
}

/* ============================ الشعب ============================ */

export interface SectionInput {
  cohortId: string;
  code: string;
}

export function validateSectionInput(input: SectionInput): ValidationResult<SectionInput> {
  const errors: FieldErrors<SectionInput> = {};
  if (!isUuid(input.cohortId)) errors.cohortId = "الدفعة مطلوبة.";
  if (!isBoundedText(input.code, 1, 20)) errors.code = "رمز الشعبة مطلوب (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, code: input.code.trim() });
}

/* ============================ السنوات والفصول ============================ */

export interface AcademicYearInput {
  universityId: string;
  label: string;
  startDate: string;
  endDate: string;
}

export function validateAcademicYearInput(
  input: AcademicYearInput,
): ValidationResult<AcademicYearInput> {
  const errors: FieldErrors<AcademicYearInput> = {};
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  if (!isBoundedText(input.label, 1, 50)) errors.label = "تسمية السنة مطلوبة (حتى ٥٠ حرفاً).";
  if (!isIsoDate(input.startDate)) errors.startDate = "تاريخ البداية غير صالح.";
  if (!isIsoDate(input.endDate)) errors.endDate = "تاريخ النهاية غير صالح.";
  if (isIsoDate(input.startDate) && isIsoDate(input.endDate) && !isOrderedRange(input.startDate, input.endDate)) {
    errors.endDate = "تاريخ النهاية يجب أن يكون بعد البداية أو مساوياً لها.";
  }
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, label: input.label.trim() });
}

export interface SemesterInput {
  academicYearId: string;
  label: string;
  startDate: string;
  endDate: string;
}

export function validateSemesterInput(
  input: SemesterInput,
): ValidationResult<SemesterInput> {
  const errors: FieldErrors<SemesterInput> = {};
  if (!isUuid(input.academicYearId)) errors.academicYearId = "السنة الأكاديمية مطلوبة.";
  if (!isBoundedText(input.label, 1, 50)) errors.label = "تسمية الفصل مطلوبة (حتى ٥٠ حرفاً).";
  if (!isIsoDate(input.startDate)) errors.startDate = "تاريخ البداية غير صالح.";
  if (!isIsoDate(input.endDate)) errors.endDate = "تاريخ النهاية غير صالح.";
  if (isIsoDate(input.startDate) && isIsoDate(input.endDate) && !isOrderedRange(input.startDate, input.endDate)) {
    errors.endDate = "تاريخ النهاية يجب أن يكون بعد البداية أو مساوياً لها.";
  }
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, label: input.label.trim() });
}
