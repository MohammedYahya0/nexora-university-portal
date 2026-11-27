import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { SemestersManager } from "@/features/admin/semesters-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import {
  loadAcademicSnapshot,
  mapAcademicYears,
  mapSemesters,
} from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الفصول الدراسية",
  description: "إدارة الفصول الدراسية وربطها بالسنوات الأكاديمية.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "الفصول الدراسية" },
];

export default async function AdminSemestersPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الفصول الدراسية" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapSemesters(snapshot);
  const academicYears = mapAcademicYears(snapshot).map((item) => ({
    id: item.id,
    name: item.label,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الفصول الدراسية"
        description="أضف فصلاً دراسياً واربطه بسنة أكاديمية، مع تواريخ فعلية وحالة واضحة."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="داخل السنة الأكاديمية">
        يتبع الفصل سنة أكاديمية واحدة، وتُمنع تداخل النطاقات الزمنية داخل السنة في قاعدة
        البيانات. الأرشفة تغيّر الحالة ولا تحذف السجل.
      </Alert>

      <SemestersManager
        rows={rows}
        academicYears={academicYears}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
