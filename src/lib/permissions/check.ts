/**
 * دوال فحص الصلاحيات والنطاق — نسخة نقية من منطق RLS/Database Functions.
 *
 * ⚠️ هذه الدوال للتحقق المبكر في الواجهة والخادم فقط. **المصدر الموثوق
 * النهائي هو RLS في PostgreSQL**؛ لا يجوز الاعتماد عليها وحدها لمنع الوصول.
 *
 * المنطق هنا مطابق لدوال:
 *   public.is_system_admin(), public.has_permission(text),
 *   public.can_access_scope(...)
 * في `supabase/migrations/007_security_helpers.sql`.
 */

import { ROLE_PERMISSIONS, type PermissionKey } from "./catalog";
import type { ActiveAssignment, ScopeRef, ViewerContext } from "./types";

/** يحوّل تاريخاً إلى صيغة YYYY-MM-DD (تنسيق مقارن نصياً). */
function toIsoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** هل التكليف سارٍ في تاريخ معيّن (الحالة + المدة)؟ */
export function isActiveAssignment(
  assignment: ActiveAssignment,
  onDate: Date = new Date(),
): boolean {
  if (assignment.status !== "active") return false;
  const today = toIsoDate(onDate);
  if (assignment.startDate && assignment.startDate > today) return false;
  if (assignment.endDate && assignment.endDate < today) return false;
  return true;
}

/** كل تكليفات السياق (أدوار + مندوبون) السارية في التاريخ المعطى. */
function activeAssignments(
  context: ViewerContext,
  onDate: Date,
): ActiveAssignment[] {
  return [...context.assignments, ...context.delegateAssignments].filter((a) =>
    isActiveAssignment(a, onDate),
  );
}

/** هل المستخدم مدير نظام بدور سارٍ؟ */
export function isSystemAdmin(
  context: ViewerContext,
  onDate: Date = new Date(),
): boolean {
  return activeAssignments(context, onDate).some(
    (a) => a.roleKey === "system_admin",
  );
}

/** هل يملك المستخدم صلاحية عبر أي دور سارٍ (أدوار أو مندوبون)؟ */
export function hasPermission(
  context: ViewerContext,
  permission: PermissionKey,
  onDate: Date = new Date(),
): boolean {
  return activeAssignments(context, onDate).some((a) =>
    (ROLE_PERMISSIONS[a.roleKey] as readonly PermissionKey[]).includes(permission),
  );
}

/**
 * هل يغطي التكليف النطاق المطلوب؟
 * القاعدة: كل بُعد محدّد في التكليف يجب أن يطابق البُعد المقابل في الطلب
 * (التكليف الأوسع يغطي الأضيق، والعكس غير صحيح).
 */
export function coversScope(
  assignment: ScopeRef,
  request: ScopeRef,
): boolean {
  const pairs: ReadonlyArray<[keyof ScopeRef, keyof ScopeRef]> = [
    ["universityId", "universityId"],
    ["collegeId", "collegeId"],
    ["departmentId", "departmentId"],
    ["majorId", "majorId"],
    ["levelId", "levelId"],
    ["cohortId", "cohortId"],
    ["sectionId", "sectionId"],
  ];
  return pairs.every(([aKey, rKey]) => {
    const assigned = assignment[aKey];
    if (assigned === null || assigned === undefined) return true;
    return assigned === request[rKey];
  });
}

/** هل يملك المستخدم وصولاً إلى النطاق المطلوب (أو أحد أسلافه)؟ */
export function canAccessScope(
  context: ViewerContext,
  scope: ScopeRef,
  onDate: Date = new Date(),
): boolean {
  if (isSystemAdmin(context, onDate)) return true;
  return activeAssignments(context, onDate).some((a) => coversScope(a, scope));
}

/**
 * هل يحق للمستخدم الوصول إلى بيانات طالب؟
 * (نفسه، أو مدير نظام، أو لديه تكليف سارٍ يغطي نطاق انتسابه السارٍ.)
 */
export function canAccessStudent(
  context: ViewerContext,
  studentProfileId: string,
  activeEnrollmentScope: ScopeRef | null,
  onDate: Date = new Date(),
): boolean {
  if (studentProfileId === context.profileId) return true;
  if (isSystemAdmin(context, onDate)) return true;
  if (!activeEnrollmentScope) return false;
  return canAccessScope(context, activeEnrollmentScope, onDate);
}
