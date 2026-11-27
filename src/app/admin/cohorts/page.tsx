import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { CohortsManager } from "@/features/admin/cohorts-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot, mapCohorts, mapLevels } from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الدفعات",
  description: "إدارة دفعات المستويات.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الدفعات" }];

export default async function AdminCohortsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الدفعات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapCohorts(snapshot);
  const levels = mapLevels(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الدفعات"
        description="كل دفعة ترتبط بمستوى واحد. يمكن أن توجد عدة دفعات للمستوى، وتُدار حالة الدفعة (نشطة/مغلقة)."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="الدفعة مرتبطة بالمستوى">
        الدفعة مرتبطة بمستوى داخل تخصص، وترث مساره الأكاديمي. لا تُحذف دفعة لها شعب أو طلاب
        مرتبطون؛ تُؤرشف بدل ذلك.
      </Alert>

      <CohortsManager
        rows={rows}
        levels={levels}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
