import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { DelegatesManager } from "@/features/admin/delegates-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadDelegatesSnapshot, mapDelegateFormOptions, mapDelegates } from "@/lib/data/delegates";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "المندوبون",
  description: "إدارة المندوبين ونطاقات تكليفهم ومددهم وحالاتهم.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "المندوبون" }];

export default async function AdminDelegatesPage() {
  const [snapshot, context] = await Promise.all([
    loadDelegatesSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة المندوبين" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const delegates = mapDelegates(snapshot);
  const options = mapDelegateFormOptions(snapshot);

  const canAssign = contextHasPermission(context, "delegates.assign");
  const canRevoke = contextHasPermission(context, "delegates.revoke");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة المندوبين"
        description="عيّن مندوبين بنطاق أكاديمي محدد ومدة، وعدّل التكليفات أو أنهِها مع حفظ السجل التاريخي."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="متصل بقاعدة البيانات">
        تُقرأ التكليفات وتُكتب عبر RLS وRPC آمنة. يسمح النظام بعدة مندوبين للنطاق نفسه،
        وللمندوب الواحد بعدة تكليفات مستقلة. الإنهاء/الإلغاء/الأرشفة تغيير حالة لا حذف.
      </Alert>

      <DelegatesManager
        delegates={delegates}
        options={options}
        canAssign={canAssign}
        canRevoke={canRevoke}
      />
    </div>
  );
}
