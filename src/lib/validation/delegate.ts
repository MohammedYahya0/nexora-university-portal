/**
 * التحقق من مدخلات إدارة المندوبين — المرحلة الثالثة (المهمة E).
 * مطابق لقيود `delegate_assignments` (FK المركّبة، سلسلة النطاق، التواريخ، الحالة)
 * في `supabase/migrations/004_roles_and_permissions.sql` و`011_delegates_rbac.sql`.
 *
 * القيود النهائية تبقى في PostgreSQL؛ هذا تحقق مبكر لرسائل أوضح.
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
import type { DelegateClosureStatus } from "@/types/delegates";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** حالات إغلاق التكليف المسموحة (مرآة `delegate_assignments_status_chk`). */
export const DELEGATE_CLOSURE_STATUSES = ["ended", "revoked", "archived"] as const;

/** النطاق الاختياري المشترك (بعد الجامعة). */
export interface DelegateScopeInput {
  collegeId: string | null;
  departmentId: string | null;
  majorId: string | null;
  levelId: string | null;
  cohortId: string | null;
  sectionId: string | null;
}

/** تحقق من سلسلة النطاق (كل بُعد حاضر يقتضي وجود أصله). */
function validateScopeChain(
  input: DelegateScopeInput,
  errors: FieldErrors<DelegateScopeInput>,
): void {
  if (input.departmentId !== null && input.collegeId === null) {
    errors.departmentId = "اختر الكلية قبل القسم.";
  }
  if (input.majorId !== null && input.collegeId === null) {
    errors.majorId = "اختر الكلية قبل التخصص.";
  }
  if (input.levelId !== null && input.majorId === null) {
    errors.levelId = "اختر التخصص قبل المستوى.";
  }
  if (input.cohortId !== null && input.levelId === null) {
    errors.cohortId = "اختر المستوى قبل الدفعة.";
  }
  if (input.sectionId !== null && input.cohortId === null) {
    errors.sectionId = "اختر الدفعة قبل الشعبة.";
  }
}

/** تحقق من صحة المعرّفات الاختيارية. */
function validateOptionalIds(
  input: DelegateScopeInput,
  errors: FieldErrors<DelegateScopeInput>,
): void {
  for (const key of [
    "collegeId",
    "departmentId",
    "majorId",
    "levelId",
    "cohortId",
    "sectionId",
  ] as const) {
    const value = input[key];
    if (value !== null && !isUuid(value)) errors[key] = "معرّف غير صالح.";
  }
}

/* ============================ التعيين ============================ */

export interface DelegateAssignInput extends DelegateScopeInput {
  email: string;
  universityId: string;
  startDate: string | null;
  endDate: string | null;
}

export function validateDelegateAssignInput(
  input: DelegateAssignInput,
): ValidationResult<DelegateAssignInput> {
  const errors: FieldErrors<DelegateAssignInput> = {};

  if (!isBoundedText(input.email, 3, 254) || !EMAIL_RE.test(input.email.trim())) {
    errors.email = "بريد إلكتروني غير صالح.";
  }
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  validateOptionalIds(input, errors);
  validateScopeChain(input, errors);

  if (input.startDate !== null && !isIsoDate(input.startDate)) {
    errors.startDate = "تاريخ بداية غير صالح.";
  }
  if (input.endDate !== null && !isIsoDate(input.endDate)) {
    errors.endDate = "تاريخ نهاية غير صالح.";
  }
  if (input.startDate !== null && input.endDate !== null && !isOrderedRange(input.startDate, input.endDate)) {
    errors.endDate = "تاريخ النهاية يجب ألا يسبق البداية.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    email: input.email.trim().toLowerCase(),
    universityId: input.universityId,
    collegeId: input.collegeId,
    departmentId: input.departmentId,
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: input.cohortId,
    sectionId: input.sectionId,
    startDate: input.startDate,
    endDate: input.endDate,
  });
}

/* ============================ التعديل ============================ */

export interface DelegateUpdateInput extends DelegateScopeInput {
  assignmentId: string;
  startDate: string | null;
  endDate: string | null;
}

export function validateDelegateUpdateInput(
  input: DelegateUpdateInput,
): ValidationResult<DelegateUpdateInput> {
  const errors: FieldErrors<DelegateUpdateInput> = {};

  if (!isUuid(input.assignmentId)) errors.assignmentId = "معرّف التكليف غير صالح.";
  validateOptionalIds(input, errors);
  validateScopeChain(input, errors);

  if (input.startDate !== null && !isIsoDate(input.startDate)) {
    errors.startDate = "تاريخ بداية غير صالح.";
  }
  if (input.endDate !== null && !isIsoDate(input.endDate)) {
    errors.endDate = "تاريخ نهاية غير صالح.";
  }
  if (input.startDate !== null && input.endDate !== null && !isOrderedRange(input.startDate, input.endDate)) {
    errors.endDate = "تاريخ النهاية يجب ألا يسبق البداية.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    assignmentId: input.assignmentId,
    collegeId: input.collegeId,
    departmentId: input.departmentId,
    majorId: input.majorId,
    levelId: input.levelId,
    cohortId: input.cohortId,
    sectionId: input.sectionId,
    startDate: input.startDate,
    endDate: input.endDate,
  });
}

/* ============================ تغيير الحالة ============================ */

export interface DelegateStatusInput {
  assignmentId: string;
  status: DelegateClosureStatus;
  reason: string | null;
}

export function validateDelegateStatusInput(
  input: DelegateStatusInput,
): ValidationResult<DelegateStatusInput> {
  const errors: FieldErrors<DelegateStatusInput> = {};

  if (!isUuid(input.assignmentId)) errors.assignmentId = "معرّف التكليف غير صالح.";
  if (!(DELEGATE_CLOSURE_STATUSES as readonly string[]).includes(input.status)) {
    errors.status = "حالة إغلاق غير مسموحة.";
  }
  if (input.reason !== null && input.reason.length > 300) {
    errors.reason = "السبب يجب ألا يتجاوز ٣٠٠ حرف.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({
    assignmentId: input.assignmentId,
    status: input.status,
    reason: trimOrNull(input.reason),
  });
}
