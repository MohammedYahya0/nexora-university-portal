/**
 * أنواع العرض (View Models) لإدارة المندوبين والأدوار — المرحلة الثالثة (المهمة E).
 *
 * آمنة للعميل (لا تستورد أي وحدة خادم). تُبنى في طبقة البيانات `@/lib/data/delegates`
 * و`@/lib/data/roles` من صفوف قاعدة البيانات (snake_case) إلى شكل camelCase.
 *
 * ملاحظة أمنية: لا يتضمّن النموذج البريد الإلكتروني (مخزّن في `auth.users` ومحجوب
 * عن RLS)؛ التكليف يتم بكتابة البريد ليُحلّ على الخادم فقط.
 */

/* ============================ الحالات ============================ */

/** حالات تكليف المندوب (مرآة لـ`delegate_assignments.status`). */
export type DelegateAssignmentStatus = "active" | "ended" | "revoked" | "archived";

/** حالات إغلاق التكليف المتاحة (بلا حذف). */
export type DelegateClosureStatus = "ended" | "revoked" | "archived";

/* ============================ نتيجة الإجراء ============================ */

export type DelegateActionResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

/* ============================ نماذج العرض ============================ */

/** نطاق التكليف بعد حل أسماء الآباء. */
export interface DelegateScopeView {
  universityId: string;
  universityName: string;
  collegeId: string | null;
  collegeName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  majorId: string | null;
  majorName: string | null;
  levelId: string | null;
  levelName: string | null;
  cohortId: string | null;
  cohortName: string | null;
  sectionId: string | null;
  sectionCode: string | null;
}

/** تكليف مندوب واحد (حالٍ أو سابق). */
export interface DelegateAssignmentView {
  id: string;
  profileId: string;
  delegateName: string;
  delegatePhone: string | null;
  roleKey: string;
  roleName: string;
  scope: DelegateScopeView;
  startDate: string;
  endDate: string | null;
  status: DelegateAssignmentStatus;
  assignedByName: string | null;
  modifiedByName: string | null;
  createdAt: string;
  updatedAt: string;
}

/** إحصاءات المندوبين الفعلية (للوحة الإدارة). */
export interface DelegateOverview {
  total: number;
  active: number;
  ended: number;
  distinctDelegates: number;
}

/* ============================ خيارات النماذج المترابطة ============================ */

export interface DelegateUniversityOption {
  id: string;
  name: string;
}
export interface DelegateCollegeOption {
  id: string;
  name: string;
  universityId: string;
}
export interface DelegateDepartmentOption {
  id: string;
  name: string;
  collegeId: string;
}
export interface DelegateMajorOption {
  id: string;
  name: string;
  collegeId: string;
}
export interface DelegateLevelOption {
  id: string;
  name: string;
  majorId: string;
}
export interface DelegateCohortOption {
  id: string;
  name: string;
  levelId: string;
}
export interface DelegateSectionOption {
  id: string;
  code: string;
  cohortId: string;
}

/** كل خيارات النماذج التي يحتاجها مدير المندوبين (تُبنى على الخادم). */
export interface DelegateFormOptions {
  universities: DelegateUniversityOption[];
  colleges: DelegateCollegeOption[];
  departments: DelegateDepartmentOption[];
  majors: DelegateMajorOption[];
  levels: DelegateLevelOption[];
  cohorts: DelegateCohortOption[];
  sections: DelegateSectionOption[];
  /** مفاتيح صلاحيات دور «مندوب» (للعرض فقط — الصلاحيات دورية لا لكل تكليف). */
  delegatePermissionKeys: string[];
}

/* ============================ كتالوج الأدوار والصلاحيات ============================ */

export interface RoleCatalogEntry {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissionKeys: string[];
}

export interface PermissionCatalogEntry {
  key: string;
  description: string;
}

/** إسناد دور إداري (لمدير النظام) — للعرض. */
export interface RoleAssignmentView {
  id: string;
  profileId: string;
  personName: string;
  roleKey: string;
  roleName: string;
  scopeLabel: string;
  startDate: string | null;
  endDate: string | null;
  status: DelegateAssignmentStatus;
  grantedByName: string | null;
}

/** الكتالوج الحقيقي للأدوار والصلاحيات من قاعدة البيانات. */
export interface RolesCatalog {
  roles: RoleCatalogEntry[];
  permissions: PermissionCatalogEntry[];
  assignments: RoleAssignmentView[];
  /** هل يعرض المشاهد إسنادات الأدوار؟ (مدير النظام عملياً). */
  canViewAssignments: boolean;
}
