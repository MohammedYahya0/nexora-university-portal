/**
 * طبقة الصلاحيات (Permissions) — المرحلة الثانية.
 */

export {
  ROLE_KEYS,
  PERMISSION_KEYS,
  ROLE_LABELS_AR,
  PERMISSION_LABELS_AR,
  ROLE_PERMISSIONS,
  permissionsForRole,
  isRoleKey,
  isPermissionKey,
} from "./catalog";
export type { RoleKey, PermissionKey } from "./catalog";

export type {
  ScopeRef,
  ActiveAssignment,
  ViewerContext,
} from "./types";

export {
  isActiveAssignment,
  isSystemAdmin,
  hasPermission,
  coversScope,
  canAccessScope,
  canAccessStudent,
} from "./check";
