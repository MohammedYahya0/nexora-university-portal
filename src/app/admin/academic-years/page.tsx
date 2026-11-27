import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicYearsManager } from "@/features/admin/academic-years-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import {
  loadAcademicSnapshot,
  mapAcademicYears,
  mapUniversities,
} from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "السنوات الأكاديمية",
  description: "إدارة السنوات الأكاديمية وتواريخها.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "السنوات الأكاديمية" },
];

export default async function AdminAcademicYearsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة السنوات الأكاديمية" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapAcademicYears(snapshot);
  const universities = mapUniversities(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة السنوات الأكاديمية"
        description="أضف السنوات الأكاديمية بتواريخها الفعلية، وافتحها أو أغلقها أو أرشفها."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="حالات السنة">
        الحالات: مخطّط ← مفتوح ← مغلق، مع إمكانية الأرشفة. تُمنع تداخل النطاقات الزمنية في
        قاعدة البيانات، ولا تُخترع تواريخ افتراضية.
      </Alert>

      <AcademicYearsManager
        rows={rows}
        universities={universities}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
