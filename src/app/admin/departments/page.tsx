import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { DepartmentsManager } from "@/features/admin/departments-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import {
  loadAcademicSnapshot,
  mapColleges,
  mapDepartments,
} from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الأقسام",
  description: "أقسام الكليات الاختيارية.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الأقسام" }];

export default async function AdminDepartmentsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الأقسام" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapDepartments(snapshot);
  const colleges = mapColleges(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الأقسام"
        description="الأقسام الأكاديمية داخل الكليات. الأقسام اختيارية ولا تُنشأ افتراضياً."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="الأقسام اختيارية">
        المرجعية نصّت على أن الأقسام اختيارية. تبقى القائمة فارغة حتى تُضاف أقسام فعلية، ولا
        تُخترع أسماؤها. التخصص يمكن أن يرتبط بقسم أو يبقى دون قسم.
      </Alert>

      <DepartmentsManager
        rows={rows}
        colleges={colleges}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
