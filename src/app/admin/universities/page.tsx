import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { UniversitiesManager } from "@/features/admin/universities-manager";
import { getViewerContext } from "@/lib/auth";
import { contextIsSystemAdmin } from "@/lib/auth/access";
import { loadAcademicSnapshot, mapUniversities } from "@/lib/data/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الجامعات",
  description: "إدارة بيانات الجامعات المفعّلة في المنصة.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الجامعات" }];

export default async function AdminUniversitiesPage() {
  const [snapshot, context] = await Promise.all([
    loadAcademicSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الجامعات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapUniversities(snapshot);
  const isAdmin = contextIsSystemAdmin(context);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الجامعات"
        description="إضافة وتعديل وأرشفة الجامعات. تُحفظ التغييرات في قاعدة البيانات وتخضع لصلاحياتك ونطاقك."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="متصل بقاعدة البيانات">
        تُقرأ البيانات وتُكتب عبر RLS. لا يظهر لك إلا ما تسمح به صلاحيتك، وإدارة الجامعات مقصورة
        على مدير النظام. الأرشفة تغيّر الحالة ولا تحذف السجل.
      </Alert>

      <UniversitiesManager
        rows={rows}
        canCreate={isAdmin}
        canUpdate={isAdmin}
        canArchive={isAdmin}
      />
    </div>
  );
}
