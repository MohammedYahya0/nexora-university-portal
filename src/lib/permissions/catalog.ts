/**
 * كتالوج الأدوار والصلاحيات (RBAC) — المرحلة الثانية.
 *
 * هذه القيم **مرآة** لبيانات `supabase/seed.sql`. أي تعديل هنا يجب أن يقابله
 * تعديل هناك. المصدر الموثوق النهائي هو قاعدة البيانات (RLS)، أما هذا الملف
 * فهو للاستخدام في الواجهة والتحقق المبكر على الخادم.
 */

export const ROLE_KEYS = [
  "system_admin",
  "university_admin",
  "college_admin",
  "delegate",
  "student",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export const PERMISSION_KEYS = [
  "academic.read",
  "academic.create",
  "academic.update",
  "academic.archive",
  "students.read",
  "students.create",
  "students.update",
  "students.enrollment.manage",
  "delegates.read",
  "delegates.assign",
  "delegates.revoke",
  "roles.read",
  "roles.manage",
  "audit.read",
  "courses.read",
  "courses.manage",
  "schedules.read",
  "schedules.manage",
  "announcements.read",
  "announcements.manage",
  "announcements.publish",
  "library.read",
  "library.manage",
  "exams.read",
  "exams.manage",
  "calendar.read",
  "calendar.manage",
  "calendar.publish",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

/** الأسماء العربية للأدوار. */
export const ROLE_LABELS_AR: Record<RoleKey, string> = {
  system_admin: "مدير النظام",
  university_admin: "مدير جامعة",
  college_admin: "مسؤول كلية",
  delegate: "مندوب",
  student: "طالب",
};

/** الأسماء العربية للصلاحيات. */
export const PERMISSION_LABELS_AR: Record<PermissionKey, string> = {
  "academic.read": "قراءة الهيكل الأكاديمي",
  "academic.create": "إنشاء عناصر أكاديمية",
  "academic.update": "تعديل عناصر أكاديمية",
  "academic.archive": "أرشفة عناصر أكاديمية",
  "students.read": "قراءة بيانات الطلاب",
  "students.create": "إضافة طلاب",
  "students.update": "تعديل بيانات الطلاب",
  "students.enrollment.manage": "إدارة الانتساب الأكاديمي",
  "delegates.read": "قراءة تكليفات المندوبين",
  "delegates.assign": "تعيين مندوبين",
  "delegates.revoke": "إنهاء تكليف مندوبين",
  "roles.read": "قراءة الأدوار والصلاحيات",
  "roles.manage": "إدارة الأدوار والصلاحيات",
  "audit.read": "قراءة سجل التدقيق",
  "courses.read": "قراءة المقررات والطرح",
  "courses.manage": "إدارة المقررات والطرح والربط",
  "schedules.read": "قراءة الجداول والمحاضرات",
  "schedules.manage": "إدارة الجداول والمحاضرات",
  "announcements.read": "قراءة الإعلانات",
  "announcements.manage": "إنشاء وتعديل الإعلانات",
  "announcements.publish": "نشر وأرشفة الإعلانات",
  "library.read": "قراءة مواد المكتبة",
  "library.manage": "رفع وإدارة مواد المكتبة",
  "exams.read": "قراءة الاختبارات",
  "exams.manage": "إدارة الاختبارات",
  "calendar.read": "قراءة التقويم الأكاديمي",
  "calendar.manage": "إدارة أحداث التقويم",
  "calendar.publish": "نشر أحداث التقويم",
};

/**
 * صلاحيات محتوى المرحلة الرابعة الممنوحة للأدوار الإدارية وللمندوب.
 * المندوب يحصل عليها أيضاً، لكن RLS يقيّده بنطاق تكليفه الساري (قرار المالك د2).
 * مرآة لـ`supabase/migrations/013_phase4_permissions_and_scope.sql`.
 */
const CONTENT_MANAGEMENT_PERMISSIONS = [
  "courses.read",
  "courses.manage",
  "schedules.read",
  "schedules.manage",
  "announcements.read",
  "announcements.manage",
  "announcements.publish",
  "library.read",
  "library.manage",
  "exams.read",
  "exams.manage",
  "calendar.read",
  "calendar.manage",
  "calendar.publish",
] as const satisfies readonly PermissionKey[];

/** صلاحيات قراءة محتوى المرحلة الرابعة للطالب (البوابات فقط). */
const CONTENT_READ_PERMISSIONS = [
  "courses.read",
  "schedules.read",
  "announcements.read",
  "library.read",
  "exams.read",
  "calendar.read",
] as const satisfies readonly PermissionKey[];

/** مصفوفة الأدوار × الصلاحيات — مطابقة لـ `supabase/seed.sql` وترحيلات المرحلة الرابعة. */
export const ROLE_PERMISSIONS: Record<RoleKey, readonly PermissionKey[]> = {
  system_admin: PERMISSION_KEYS,
  university_admin: [
    "academic.read",
    "academic.create",
    "academic.update",
    "academic.archive",
    "students.read",
    "students.create",
    "students.update",
    "students.enrollment.manage",
    "delegates.read",
    "delegates.assign",
    "delegates.revoke",
    "roles.read",
    "audit.read",
    ...CONTENT_MANAGEMENT_PERMISSIONS,
  ],
  college_admin: [
    "academic.read",
    "academic.create",
    "academic.update",
    "students.read",
    "students.update",
    "students.enrollment.manage",
    "delegates.read",
    "delegates.assign",
    "roles.read",
    ...CONTENT_MANAGEMENT_PERMISSIONS,
  ],
  delegate: ["academic.read", "students.read", ...CONTENT_MANAGEMENT_PERMISSIONS],
  student: ["academic.read", "students.read", ...CONTENT_READ_PERMISSIONS],
};

/** يعيد صلاحيات دور معيّن (مصفوفة ثابتة). */
export function permissionsForRole(role: RoleKey): readonly PermissionKey[] {
  return ROLE_PERMISSIONS[role];
}

/** يتحقق أن نصاً ما هو مفتاح دور معروف. */
export function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

/** يتحقق أن نصاً ما هو مفتاح صلاحية معروف. */
export function isPermissionKey(value: string): value is PermissionKey {
  return (PERMISSION_KEYS as readonly string[]).includes(value);
}
