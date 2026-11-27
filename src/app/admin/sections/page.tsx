import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { SectionsManager } from "@/features/admin/sections-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot, mapCohorts, mapSections } from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الشعب",
  description: "إدارة الشعب داخل الدفعات.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الشعب" }];

export default async function AdminSectionsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الشعب" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapSections(snapshot);
  const cohorts = mapCohorts(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الشعب"
        description="الشعب اختيارية. أضف شعبة واربطها بدفعة. رمز الشعبة فريد داخل الدفعة."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="الشعب اختيارية">
        لا تُنشأ شعب افتراضية. تبقى القائمة فارغة حتى تُضاف شعب فعلية، وتُستخدم الأرشفة بدل
        الحذف عند وجود ارتباطات.
      </Alert>

      <SectionsManager
        rows={rows}
        cohorts={cohorts}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
