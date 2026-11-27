/**
 * بيانات الإدارة التجريبية: إحصاءات، طلاب، مندوبون، أدوار، وصلاحيات.
 *
 * ⚠️ لا تُنفَّذ أي صلاحيات حقيقية. هذه بيانات عرض فقط.
 * ملاحظة: أُزيل سجل التدقيق التجريبي في المرحلة الثالثة (المهمة G) واستُبدل
 * بسجل حقيقي من قاعدة البيانات عبر `/admin/audit-logs`.
 */

import type {
  Delegate,
  Permission,
  RoleDefinition,
  StatItem,
  Student,
} from "@/types";

/* ============================ إحصاءات عامة ============================ */

export const adminStats: StatItem[] = [
  { id: "st-1", label: "الجامعات", value: "1", hint: "جهة مفعّلة" },
  { id: "st-2", label: "الكليات", value: "1", hint: "داخل الجامعة" },
  { id: "st-3", label: "التخصصات", value: "1", hint: "تخصص مفعّل" },
  {
    id: "st-4",
    label: "الطلاب",
    value: "184",
    hint: "إجمالي الحسابات",
    trend: { direction: "up", label: "12 هذا الفصل" },
  },
  {
    id: "st-5",
    label: "المندوبون",
    value: "4",
    hint: "بصلاحيات محددة",
    trend: { direction: "flat", label: "دون تغيير" },
  },
  {
    id: "st-6",
    label: "المقررات",
    value: "8",
    hint: "المستوى الرابع",
  },
];

/* ============================ الطلاب ============================ */

const DEMO_STUDENT_NAMES = [
  "ريم عبدالله الشميري",
  "محمد أحمد الأهدل",
  "سارة ناصر الحداد",
  "عبدالرحمن سامي المخلافي",
  "هدى ياسر العماري",
  "يوسف خالد باوزير",
  "فاطمة علي النهمي",
  "أحمد صالح الشرعبي",
  "نور محمد المأموني",
  "بشار عبدالغني الحكيمي",
  "لمياء فؤاد العزي",
  "معاذ طارق الوصابي",
];

export const adminStudents: Student[] = DEMO_STUDENT_NAMES.map((fullName, index) => {
  const levelIndex = index % 4;
  const levelId = `lvl-${levelIndex + 1}`;
  const number = 10450 + index * 7;

  return {
    id: `stu-demo-${String(index + 2).padStart(3, "0")}`,
    fullName,
    email: `student${index + 2}@example.edu`,
    studentNumber: `202${2 + levelIndex}-${number}`,
    universityId: "uni-saba",
    collegeId: "col-admin-finance",
    majorId: "maj-finance-banking",
    levelId,
    cohortId: `coh-${levelId}`,
    status: index === 11 ? "pending" : index === 7 ? "suspended" : "active",
    enrolledAt: `202${3 - Math.min(levelIndex, 3)}-09-15`,
  };
});

/* ============================ المندوبون ============================ */

export const adminDelegates: Delegate[] = [
  {
    id: "dlg-demo-001",
    fullName: "خالد سعيد المأموني",
    email: "khaled.almamouni@example.edu",
    scope: {
      universityId: "uni-saba",
      collegeId: "col-admin-finance",
      majorId: "maj-finance-banking",
      levelIds: ["lvl-4"],
    },
    status: "active",
    assignedAt: "2026-09-14",
    permissions: ["schedule:write", "announcement:publish", "resource:upload", "exam:create"],
  },
  {
    id: "dlg-demo-002",
    fullName: "أسماء عبدالوهاب الجرادي",
    email: "asmaa.aljaradi@example.edu",
    scope: {
      universityId: "uni-saba",
      collegeId: "col-admin-finance",
      majorId: "maj-finance-banking",
      levelIds: ["lvl-3"],
    },
    status: "active",
    assignedAt: "2026-09-14",
    permissions: ["schedule:write", "announcement:publish", "resource:upload"],
  },
  {
    id: "dlg-demo-003",
    fullName: "طارق حسين الرعيني",
    email: "tareq.alraeeni@example.edu",
    scope: {
      universityId: "uni-saba",
      collegeId: "col-admin-finance",
      majorId: "maj-finance-banking",
      levelIds: ["lvl-2"],
    },
    status: "active",
    assignedAt: "2026-09-16",
    permissions: ["announcement:publish", "resource:upload"],
  },
  {
    id: "dlg-demo-004",
    fullName: "منى أحمد القدسي",
    email: "mona.alqudsi@example.edu",
    scope: {
      universityId: "uni-saba",
      collegeId: "col-admin-finance",
      majorId: "maj-finance-banking",
      levelIds: ["lvl-1"],
    },
    status: "pending",
    assignedAt: "2026-11-02",
    permissions: ["resource:upload"],
  },
];

/* ============================ الصلاحيات ============================ */

export const permissions: Permission[] = [
  { key: "university:manage", label: "إدارة الجامعات", group: "الهيكل الأكاديمي" },
  { key: "college:manage", label: "إدارة الكليات", group: "الهيكل الأكاديمي" },
  { key: "major:manage", label: "إدارة التخصصات", group: "الهيكل الأكاديمي" },
  { key: "level:manage", label: "إدارة المستويات والدفعات", group: "الهيكل الأكاديمي" },
  { key: "student:manage", label: "إدارة الطلاب", group: "الأشخاص" },
  { key: "delegate:manage", label: "إدارة المندوبين", group: "الأشخاص" },
  { key: "role:manage", label: "إدارة الأدوار والصلاحيات", group: "الأمان" },
  { key: "audit:view", label: "عرض سجل التدقيق", group: "الأمان" },
  { key: "schedule:write", label: "إضافة وتحديث الجداول", group: "المحتوى" },
  { key: "announcement:publish", label: "نشر الإعلانات", group: "المحتوى" },
  { key: "resource:upload", label: "رفع المحاضرات والملفات", group: "المحتوى" },
  { key: "exam:create", label: "إضافة الاختبارات", group: "المحتوى" },
];

/* ============================ الأدوار ============================ */

export const roles: RoleDefinition[] = [
  {
    id: "role-system-admin",
    name: "مدير النظام",
    description: "صلاحية كاملة على المنصة وإعداداتها.",
    scopeLabel: "المنصة بالكامل",
    permissions: permissions.map((item) => item.key),
    isSystem: true,
  },
  {
    id: "role-university-admin",
    name: "مدير جامعة",
    description: "إدارة الهيكل الأكاديمي والأشخاص داخل جامعة واحدة.",
    scopeLabel: "جامعة واحدة",
    permissions: [
      "college:manage",
      "major:manage",
      "level:manage",
      "student:manage",
      "delegate:manage",
      "audit:view",
    ],
    isSystem: true,
  },
  {
    id: "role-college-admin",
    name: "مسؤول كلية",
    description: "إدارة التخصصات والمستويات والطلاب داخل كلية واحدة.",
    scopeLabel: "كلية واحدة",
    permissions: ["major:manage", "level:manage", "student:manage", "delegate:manage"],
    isSystem: true,
  },
  {
    id: "role-delegate",
    name: "مندوب",
    description: "نشر المحتوى الأكاديمي ضمن نطاق تكليف محدد فقط.",
    scopeLabel: "تخصص ومستويات محددة",
    permissions: ["schedule:write", "announcement:publish", "resource:upload", "exam:create"],
    isSystem: true,
  },
  {
    id: "role-student",
    name: "طالب",
    description: "الاطلاع على محتوى مستواه الدراسي وملفه الشخصي.",
    scopeLabel: "ملفه الأكاديمي",
    permissions: [],
    isSystem: true,
  },
];

/* ============================ سجل التدقيق ============================ */
// أُزيل في المهمة G: سجل العمليات الآن حقيقي عبر `read_audit_logs` (RLS + نطاق).

export const roleNameById: Record<string, string> = Object.fromEntries(
  roles.map((role) => [role.id, role.name]),
);
