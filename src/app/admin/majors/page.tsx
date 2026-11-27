import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { MajorsManager } from "@/features/admin/majors-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import {
  loadAcademicSnapshot,
  mapColleges,
  mapMajors,
} from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "التخصصات",
  description: "إدارة التخصصات وربطها بالكليات والأقسام.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "التخصصات" }];

export default async function AdminMajorsPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة التخصصات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapMajors(snapshot);
  const colleges = mapColleges(snapshot).map((item) => ({
    id: item.id,
    name: item.name,
  }));
  const departments = snapshot.departments.map((row) => ({
    id: row.id,
    name: row.name,
    collegeId: row.college_id,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة التخصصات"
        description="أضف وعدّل التخصصات. يرتبط التخصص بكلية واحدة، ويمكن ربطه بقسم اختياري داخل الكلية نفسها."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="قاعدة الاتساق">
        عند اختيار قسم، يُتحقق خادمياً من أن القسم والكلية تابعان للكلية نفسها. الأرشفة تُبقي
        التاريخ بدل الحذف النهائي.
      </Alert>

      <MajorsManager
        rows={rows}
        colleges={colleges}
        departments={departments}
        canCreate={contextHasPermission(context, "academic.create")}
        canUpdate={contextHasPermission(context, "academic.update")}
        canArchive={contextHasPermission(context, "academic.archive")}
      />
    </div>
  );
}
