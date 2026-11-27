/**
 * التحقق من مدخلات إدارة الطلاب — المرحلة الثالثة (المهمة D).
 * مطابق لقيود CHECK/FK في `supabase/migrations/003_auth_profiles.sql` و`005`.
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

/** تعبير بريد إلكتروني مبسّط (التحقق النهائي من المزوّد). */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** حالات حساب الطالب المسموحة. */
export const STUDENT_ACCOUNT_STATUSES = [
  "active",
  "pending",
  "suspended",
  "disabled",
] as const;

/** حالات إغلاق الانتساب النهائية. */
export const ENROLLMENT_CLOSURE_STATUSES = ["ended", "graduated", "withdrawn"] as const;

/* ============================ الإضافة ============================ */

export interface StudentCreateInput {
  email: string;
  fullName: string;
  studentNumber: string | null;
  majorId: string;
  levelId: string;
  cohortId: string;
  sectionId: string | null;
}

export function validateStudentCreateInput(
  input: StudentCreateInput,
): ValidationResult<StudentCreateInput> {
  const errors: FieldErrors<StudentCreateInput> = {};

  if (!isBoundedText(input.email, 3, 254) || !EMAIL_RE.test(input.email.trim())) {
    errors.email = "بريد إلكتروني غير صالح.";
  }
  if (!isBoundedText(input.fullName, 1, 120)) {
    errors.fullName = "الاسم الكامل مطلوب (حتى ١٢٠ حرفاً).";
  }
  if (input.studentNumber !== null && !isBoundedText(input.studentNumber, 1, 40)) {
    errors.studentNumber = "الرقم الجامعي يجب ألا يتجاوز ٤٠ حرفاً.";
  }
  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (!isUuid(input.levelId)) errors.levelId = "المستوى مطلوب.";
  if (!isUuid(input.cohortId)) errors.cohortId = "الدفعة مطلوبة.";
  if (input.sectionId !== null && !isUuid(input.sectionId)) {
    errors.sectionId = "الشعبة غير صالحة.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    email: input.email.trim().toLowerCase(),
    fullName: input.fullName.trim(),
    studentNumber: trimOrNull(input.studentNumber),
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: input.cohortId,
    sectionId: input.sectionId,
  });
}

/* ============================ التعديل ============================ */

export interface StudentUpdateInput {
  fullName: string;
  phone: string | null;
  studentNumber: string | null;
  status: (typeof STUDENT_ACCOUNT_STATUSES)[number];
}

export function validateStudentUpdateInput(
  input: StudentUpdateInput,
): ValidationResult<StudentUpdateInput> {
  const errors: FieldErrors<StudentUpdateInput> = {};

  if (!isBoundedText(input.fullName, 1, 120)) {
    errors.fullName = "الاسم الكامل مطلوب (حتى ١٢٠ حرفاً).";
  }
  if (input.phone !== null && !isBoundedText(input.phone, 1, 20)) {
    errors.phone = "رقم الهاتف يجب ألا يتجاوز ٢٠ حرفاً.";
  }
  if (input.studentNumber !== null && !isBoundedText(input.studentNumber, 1, 40)) {
    errors.studentNumber = "الرقم الجامعي يجب ألا يتجاوز ٤٠ حرفاً.";
  }
  if (!(STUDENT_ACCOUNT_STATUSES as readonly string[]).includes(input.status)) {
    errors.status = "حالة حساب غير مسموحة.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    fullName: input.fullName.trim(),
    phone: trimOrNull(input.phone),
    studentNumber: trimOrNull(input.studentNumber),
    status: input.status,
  });
}

/* ============================ تغيير الانتساب ============================ */

export interface EnrollmentChangeInput {
  majorId: string;
  levelId: string;
  cohortId: string;
  sectionId: string | null;
  reason: string | null;
}

export function validateEnrollmentChangeInput(
  input: EnrollmentChangeInput,
): ValidationResult<EnrollmentChangeInput> {
  const errors: FieldErrors<EnrollmentChangeInput> = {};

  if (!isUuid(input.majorId)) errors.majorId = "التخصص مطلوب.";
  if (!isUuid(input.levelId)) errors.levelId = "المستوى مطلوب.";
  if (!isUuid(input.cohortId)) errors.cohortId = "الدفعة مطلوبة.";
  if (input.sectionId !== null && !isUuid(input.sectionId)) {
    errors.sectionId = "الشعبة غير صالحة.";
  }
  if (input.reason !== null && input.reason.length > 300) {
    errors.reason = "السبب يجب ألا يتجاوز ٣٠٠ حرف.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: input.cohortId,
    sectionId: input.sectionId,
    reason: trimOrNull(input.reason),
  });
}

/* ============================ إنهاء الانتساب ============================ */

export interface EnrollmentEndInput {
  status: (typeof ENROLLMENT_CLOSURE_STATUSES)[number];
  reason: string | null;
}

export function validateEnrollmentEndInput(
  input: EnrollmentEndInput,
): ValidationResult<EnrollmentEndInput> {
  const errors: FieldErrors<EnrollmentEndInput> = {};

  if (!(ENROLLMENT_CLOSURE_STATUSES as readonly string[]).includes(input.status)) {
    errors.status = "حالة إغلاق غير مسموحة.";
  }
  if (input.reason !== null && input.reason.length > 300) {
    errors.reason = "السبب يجب ألا يتجاوز ٣٠٠ حرف.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ status: input.status, reason: trimOrNull(input.reason) });
}
