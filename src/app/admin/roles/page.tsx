import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { RolesView } from "@/features/admin/roles-view";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadRolesSnapshot, mapRolesCatalog } from "@/lib/data/roles";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الأدوار والصلاحيات",
  description: "الأدوار المعرّفة ومصفوفة الصلاحيات وإسنادات الأدوار.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "الأدوار والصلاحيات" },
];

export default async function AdminRolesPage() {
  const [snapshot, context] = await Promise.all([loadRolesSnapshot(), getViewerContext()]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الأدوار والصلاحيات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const canViewAssignments = contextHasPermission(context, "roles.read");
  const catalog = mapRolesCatalog(snapshot, canViewAssignments);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الأدوار والصلاحيات"
        description="الكتالوج الحقيقي للأدوار الخمسة ومصفوفة صلاحياتها من قاعدة البيانات، مع إسنادات الأدوار."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="قراءة من قاعدة البيانات">
        تُعرض الأدوار والصلاحيات كما هي معرّفة فعلياً، ويُفرض التحقق منها خادمياً في RLS.
        تعديل المصفوفة وإسناد الأدوار الإدارية من الواجهة مُؤجَّلان بقرار من المالك.
      </Alert>

      <RolesView catalog={catalog} />
    </div>
  );
}
