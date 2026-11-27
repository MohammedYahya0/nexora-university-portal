import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { LevelsManager } from "@/features/admin/levels-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot, mapLevels, mapMajors } from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "المستويات الدراسية",
  description: "إدارة المستويات داخل كل تخصص.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "المستويات" }];

export default async function AdminLevelsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة المستويات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapLevels(snapshot);
  const majors = mapMajors(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة المستويات"
        description="أضف مستويات دراسية داخل كل تخصص. الترتيب رقم موجب فريد داخل التخصص."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="عدد المستويات غير مثبّت">
        لا يفترض النظام عدداً محدداً من المستويات. تُدار الأعداد حسب الحاجة، ويُفرض التكرار
        (التخصص + الترتيب) في قاعدة البيانات.
      </Alert>

      <LevelsManager
        rows={rows}
        majors={majors}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
