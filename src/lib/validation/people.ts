/**
 * التحقق من مدخلات الأشخاص: الملف الشخصي، الرقم الجامعي، والانتساب الأكاديمي.
 */

import {
  fail,
  isBoundedText,
  isIsoDate,
  isOrderedRange,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";

/* ============================ الملف الشخصي ============================ */

export interface ProfileInput {
  fullName: string;
  phone?: string | null;
}

export function validateProfileInput(input: ProfileInput): ValidationResult<ProfileInput> {
  const errors: FieldErrors<ProfileInput> = {};
  if (!isBoundedText(input.fullName, 1, 120)) {
    errors.fullName = "الاسم الكامل مطلوب (حتى ١٢٠ حرفاً).";
  }
  const phone = trimOrNull(input.phone);
  if (phone && phone.length > 20) errors.phone = "رقم الهاتف طويل جداً (حتى ٢٠ حرفاً).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ fullName: input.fullName.trim(), phone });
}

/* ============================ الرقم الجامعي ============================ */

export interface StudentNumberInput {
  studentNumber: string | null;
}

export function validateStudentNumber(
  value: unknown,
): ValidationResult<StudentNumberInput> {
  const normalized = trimOrNull(value);
  if (normalized !== null && normalized.length > 40) {
    return fail<StudentNumberInput>({
      studentNumber: "الرقم الجامعي طويل جداً (حتى ٤٠ حرفاً).",
    });
  }
  return ok({ studentNumber: normalized });
}

/* ============================ الانتساب الأكاديمي ============================ */

export interface EnrollmentInput {
  studentId: string;
  majorId: string;
  levelId: string;
  cohortId: string;
  sectionId?: string | null;
  reason?: string | null;
}

export function validateEnrollmentInput(
  input: EnrollmentInput,
): ValidationResult<EnrollmentInput> {
  const errors: FieldErrors<EnrollmentInput> = {};
  if (!isUuid(input.studentId)) errors.studentId = "الطالب مطلوب.";
  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (!isUuid(input.levelId)) errors.levelId = "المستوى مطلوب.";
  if (!isUuid(input.cohortId)) errors.cohortId = "الدفعة مطلوبة.";
  if (input.sectionId != null && input.sectionId !== "" && !isUuid(input.sectionId)) {
    errors.sectionId = "معرّف الشعبة غير صالح.";
  }
  const reason = trimOrNull(input.reason);
  if (reason && reason.length > 300) errors.reason = "السبب طويل جداً (حتى ٣٠٠ حرف).";
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    studentId: input.studentId,
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: input.cohortId,
    sectionId: trimOrNull(input.sectionId),
    reason,
  });
}

/* ============================ فترات (مساعد) ============================ */

export interface DatedInput {
  startDate: string;
  endDate?: string | null;
}

export function validateDatedInput(input: DatedInput): ValidationResult<DatedInput> {
  const errors: FieldErrors<DatedInput> = {};
  if (!isIsoDate(input.startDate)) errors.startDate = "تاريخ البداية غير صالح.";
  const end = trimOrNull(input.endDate);
  if (end !== null) {
    if (!isIsoDate(end)) {
      errors.endDate = "تاريخ النهاية غير صالح.";
    } else if (isIsoDate(input.startDate) && !isOrderedRange(input.startDate, end)) {
      errors.endDate = "تاريخ النهاية يجب أن يكون بعد البداية أو مساوياً لها.";
    }
  }
  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ startDate: input.startDate, endDate: end });
}
