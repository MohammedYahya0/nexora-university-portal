import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { CollegesManager } from "@/features/admin/colleges-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import {
  loadAcademicSnapshot,
  mapColleges,
  mapUniversities,
} from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الكليات",
  description: "إدارة الكليات التابعة لكل جامعة.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الكليات" }];

export default async function AdminCollegesPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الكليات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapColleges(snapshot);
  const universities = mapUniversities(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الكليات"
        description="أضف وعدّل الكليات واربط كل كلية بجامعتها. تُحفظ التغييرات في قاعدة البيانات."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="متصل بقاعدة البيانات">
        كلية تحت جامعة واحدة. يُمنع التكرار داخل نطاق الجامعة، وتُستخدم الأرشفة بدل الحذف عند
        وجود سجلات مرتبطة.
      </Alert>

      <CollegesManager
        rows={rows}
        universities={universities}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
