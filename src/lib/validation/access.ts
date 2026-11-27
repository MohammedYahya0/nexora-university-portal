/**
 * التحقق من النطاق والتكليفات (الأدوار والمندوبون).
 * مطابق لقيود `role_assignments_scope_chain_chk` و`delegate_assignments_scope_chain_chk`
 * في `supabase/migrations/004_roles_and_permissions.sql`.
 */

import { isRoleKey, type RoleKey } from "@/lib/permissions";
import {
  fail,
  isIsoDate,
  isOrderedRange,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";

/* ============================ سلسلة النطاق ============================ */

export interface ScopeInput {
  universityId?: string | null;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
}

/**
 * يتحقق أن النطاق سلسلة متصلة: كل بُعد حاضر يقتضي وجود أصله.
 * ويعيد النطاق مُطبَّعاً (الفارغ → null).
 */
export function validateScopeChain(
  input: ScopeInput,
): ValidationResult<Required<ScopeInput>> {
  const scope: Required<ScopeInput> = {
    universityId: trimOrNull(input.universityId),
    collegeId: trimOrNull(input.collegeId),
    departmentId: trimOrNull(input.departmentId),
    majorId: trimOrNull(input.majorId),
    levelId: trimOrNull(input.levelId),
    cohortId: trimOrNull(input.cohortId),
    sectionId: trimOrNull(input.sectionId),
  };

  const errors: FieldErrors<ScopeInput> = {};

  const uuidFields: Array<keyof ScopeInput> = [
    "universityId",
    "collegeId",
    "departmentId",
    "majorId",
    "levelId",
    "cohortId",
    "sectionId",
  ];
  for (const field of uuidFields) {
    const value = scope[field];
    if (value !== null && !isUuid(value)) {
      errors[field] = "معرّف غير صالح.";
    }
  }

  if (scope.collegeId !== null && scope.universityId === null) {
    errors.universityId = "الكلية تتطلب تحديد الجامعة.";
  }
  if (scope.departmentId !== null && scope.collegeId === null) {
    errors.collegeId = "القسم يتطلب تحديد الكلية.";
  }
  if (scope.majorId !== null && scope.collegeId === null) {
    errors.collegeId = "التخصص يتطلب تحديد الكلية.";
  }
  if (scope.levelId !== null && scope.majorId === null) {
    errors.majorId = "المستوى يتطلب تحديد التخصص.";
  }
  if (scope.cohortId !== null && scope.levelId === null) {
    errors.levelId = "الدفعة تتطلب تحديد المستوى.";
  }
  if (scope.sectionId !== null && scope.cohortId === null) {
    errors.cohortId = "الشعبة تتطلب تحديد الدفعة.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok(scope);
}

/* ============================ إسناد دور ============================ */

export interface RoleAssignmentInput extends ScopeInput {
  profileId: string;
  roleKey: RoleKey;
  startDate?: string | null;
  endDate?: string | null;
}

export function validateRoleAssignmentInput(
  input: RoleAssignmentInput,
): ValidationResult<RoleAssignmentInput> {
  const errors: FieldErrors<RoleAssignmentInput> = {};

  if (!isUuid(input.profileId)) errors.profileId = "المستخدم مطلوب.";
  if (!isRoleKey(input.roleKey)) errors.roleKey = "دور غير معروف.";

  const scopeResult = validateScopeChain(input);
  if (!scopeResult.ok) {
    Object.assign(errors, scopeResult.errors);
  }

  const start = trimOrNull(input.startDate);
  const end = trimOrNull(input.endDate);
  if (start !== null && !isIsoDate(start)) errors.startDate = "تاريخ البداية غير صالح.";
  if (end !== null && !isIsoDate(end)) errors.endDate = "تاريخ النهاية غير صالح.";
  if (start !== null && end !== null && isIsoDate(start) && isIsoDate(end) && !isOrderedRange(start, end)) {
    errors.endDate = "تاريخ النهاية يجب أن يكون بعد البداية أو مساوياً لها.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, startDate: start, endDate: end });
}

/* ============================ تكليف مندوب ============================ */

export interface DelegateAssignmentInput extends ScopeInput {
  profileId: string;
  universityId: string;
  startDate: string;
  endDate?: string | null;
}

export function validateDelegateAssignmentInput(
  input: DelegateAssignmentInput,
): ValidationResult<DelegateAssignmentInput> {
  const errors: FieldErrors<DelegateAssignmentInput> = {};

  if (!isUuid(input.profileId)) errors.profileId = "المستخدم مطلوب.";
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";

  const scopeResult = validateScopeChain({ ...input, universityId: input.universityId });
  if (!scopeResult.ok) {
    Object.assign(errors, scopeResult.errors);
  }

  const start = trimOrNull(input.startDate);
  const end = trimOrNull(input.endDate);
  if (start === null || !isIsoDate(start)) errors.startDate = "تاريخ البداية مطلوب وصالح.";
  if (end !== null && !isIsoDate(end)) errors.endDate = "تاريخ النهاية غير صالح.";
  if (start !== null && end !== null && isIsoDate(start) && isIsoDate(end) && !isOrderedRange(start, end)) {
    errors.endDate = "تاريخ النهاية يجب أن يكون بعد البداية أو مساوياً لها.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok({ ...input, startDate: start ?? "", endDate: end });
}
