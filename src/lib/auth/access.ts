/**
 * منطق تحديد المساحات (Areas) وصفحة الهبوط — دوال نقية بلا اعتماديات خادم.
 *
 * تُستخدم في:
 * - الوسيط (`src/proxy.ts`) للتوجيه بعد المصادقة.
 * - تخطيطات المساحات في `src/app` لفحص النطاق قبل العرض.
 *
 * ⚠️ هذه دوال تحقق مبكر فقط. **المصدر الموثوق النهائي هو RLS في PostgreSQL**؛
 * لا يجوز الاعتماد عليها وحدها لمنع الوصول إلى البيانات.
 */

import {
  ROLE_LABELS_AR,
  hasPermission,
  isActiveAssignment,
  isSystemAdmin,
  type ActiveAssignment,
  type PermissionKey,
  type RoleKey,
  type ViewerContext,
} from "@/lib/permissions";

/** المساحات المحمية في المنصة. */
export type PortalArea = "admin" | "delegate" | "student";

/** الأدوار التي تمنح الوصول إلى مساحة الإدارة. */
export const ADMIN_ROLE_KEYS: readonly RoleKey[] = [
  "system_admin",
  "university_admin",
  "college_admin",
];

/** كل التكليفات السارية (أدوار + مندوبون) في التاريخ الحالي. */
export function activeAssignments(context: ViewerContext | null): ActiveAssignment[] {
  if (!context) return [];
  return [...context.assignments, ...context.delegateAssignments].filter((a) =>
    isActiveAssignment(a),
  );
}

/** مفاتيح الأدوار السارية (بلا تكرار). */
export function activeRoleKeys(context: ViewerContext | null): RoleKey[] {
  const keys = new Set<RoleKey>();
  for (const assignment of activeAssignments(context)) keys.add(assignment.roleKey);
  return [...keys];
}

/** المساحات المتاحة للمستخدم وفق أدواره السارية. */
export function areasForContext(context: ViewerContext | null): PortalArea[] {
  const roles = activeRoleKeys(context);
  const areas: PortalArea[] = [];
  if (ADMIN_ROLE_KEYS.some((role) => roles.includes(role))) areas.push("admin");
  if (roles.includes("delegate")) areas.push("delegate");
  if (roles.includes("student")) areas.push("student");
  return areas;
}

/** هل يملك المستخدم وصولاً إلى مساحة معيّنة؟ */
export function canAccessArea(
  context: ViewerContext | null,
  area: PortalArea,
): boolean {
  return areasForContext(context).includes(area);
}

/** صفحة الهبوط بعد تسجيل الدخول (أعلى مساحة متاحة، وإلا الواجهة العامة). */
export function resolveLandingPath(context: ViewerContext | null): string {
  const areas = areasForContext(context);
  if (areas.includes("admin")) return "/admin";
  if (areas.includes("delegate")) return "/delegate";
  if (areas.includes("student")) return "/student";
  return "/";
}

/**
 * هل المستخدم مدير نظام بدور سارٍ؟ نسخة آمنة مع `null`.
 * تُستخدم في الواجهة لعرض/إخفاء العناصر، والقرار النهائي يبقى لـRLS.
 */
export function contextIsSystemAdmin(context: ViewerContext | null): boolean {
  return context ? isSystemAdmin(context) : false;
}

/**
 * هل يملك المستخدم صلاحية معيّنة عبر أي دور سارٍ؟ نسخة آمنة مع `null`.
 * للتحقق المبكر فقط؛ RLS في القاعدة هو المصدر الموثوق.
 */
export function contextHasPermission(
  context: ViewerContext | null,
  permission: PermissionKey,
): boolean {
  return context ? hasPermission(context, permission) : false;
}

/** التسمية العربية لدور المستخدم في مساحة معيّنة. */
export function areaRoleLabel(
  context: ViewerContext | null,
  area: PortalArea,
): string {
  const roles = activeRoleKeys(context);
  const preferred: readonly RoleKey[] =
    area === "admin"
      ? ADMIN_ROLE_KEYS
      : area === "delegate"
        ? ["delegate"]
        : ["student"];
  const found = preferred.find((role) => roles.includes(role));
  return found ? ROLE_LABELS_AR[found] : "مستخدم";
}
