import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AuditLogManager } from "@/features/admin/audit-log-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission, contextIsSystemAdmin } from "@/lib/auth/access";
import { loadAuditLogs } from "@/lib/data/audit";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "سجل العمليات",
  description: "سجل تدقيق حقيقي لكل العمليات الإدارية ضمن نطاقك.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "سجل العمليات" },
];

export default async function AdminAuditLogsPage() {
  const context = await getViewerContext();
  const canRead = contextIsSystemAdmin(context) || contextHasPermission(context, "audit.read");

  if (!canRead) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="سجل العمليات" breadcrumbs={breadcrumbs} />
        <Alert tone="warning" title="لا تملك صلاحية قراءة السجل">
          قراءة سجل التدقيق تتطلب صلاحية «قراءة سجل التدقيق» أو دور مدير النظام. تواصل مع مدير
          النظام لمنحك الصلاحية.
        </Alert>
      </div>
    );
  }

  const result = await loadAuditLogs(200);

  if (result.status === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="سجل العمليات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="تعذّر قراءة السجل">
          تعذّر قراءة السجل حالياً. حاول مرة أخرى أو تواصل مع مدير النظام.
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="سجل العمليات"
        description="كل عملية إدارية (إضافة/تعديل/أرشفة/تكليف) مسجّلة مع المنفّذ والقيم القديمة والجديدة."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="سجل ثابت للقراءة فقط">
        المنفّذ يُسجَّل من الجلسة على الخادم لا من الواجهة، ويُعرض السجل ضمن نطاقك فقط. السجل
        إضافي (append-only): لا يمكن تعديله أو حذفه، ويُحجب عن من لا يملك صلاحية قراءته.
      </Alert>

      <AuditLogManager entries={result.entries} />
    </div>
  );
}
