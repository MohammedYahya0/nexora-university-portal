/**
 * المندوب التجريبي ونطاق تكليفه.
 *
 * ⚠️ نطاق التكليف محدود بمستويات معينة داخل كلية واحدة، ولا يمتد إلى
 * الجامعة كلها. هذا مهم للعرض: المندوب لا يملك صلاحية عامة.
 */

import type { Delegate } from "@/types";

export const currentDelegate: Delegate = {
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
  permissions: [
    "schedule:write",
    "announcement:publish",
    "resource:upload",
    "exam:create",
  ],
};

export const delegateScopeLabel =
  "المستوى الرابع — علوم مالية ومصرفية — كلية العلوم الإدارية والمالية";

/** مؤشرات سريعة للوحة المندوب */
export const delegateQuickStats = [
  { id: "dq-1", label: "الجداول المنشورة", value: "2", hint: "ضمن نطاق التكليف" },
  { id: "dq-2", label: "الإعلانات المنشورة", value: "5", hint: "هذا الفصل" },
  { id: "dq-3", label: "الملفات المرفوعة", value: "10", hint: "محاضرات ومستندات" },
  { id: "dq-4", label: "الاختبارات المضافة", value: "8", hint: "نصفي وقصير" },
];

export interface DelegateActivity {
  id: string;
  action: string;
  target: string;
  at: string;
}

export const delegateActivity: DelegateActivity[] = [
  {
    id: "act-01",
    action: "رفع محاضرة",
    target: "محاضرة 3 — نماذج تقييم المخاطر الائتمانية",
    at: "2026-11-13T10:00:00",
  },
  {
    id: "act-02",
    action: "تعديل جدول",
    target: "موعد مقرر FIN402 — يوم الاثنين",
    at: "2026-11-10T11:30:00",
  },
  {
    id: "act-03",
    action: "نشر إعلان",
    target: "بدء التسجيل للاختبارات النصفية",
    at: "2026-11-12T09:00:00",
  },
  {
    id: "act-04",
    action: "إضافة اختبار",
    target: "اختبار قصير — عمليات المصارف الإسلامية",
    at: "2026-11-08T08:20:00",
  },
  {
    id: "act-05",
    action: "رفع مستند",
    target: "أوراق عمل — الأساليب الكمية",
    at: "2026-11-05T11:10:00",
  },
];
