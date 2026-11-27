import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { StudentsManager } from "@/features/admin/students-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadStudentsSnapshot, mapStudentFormOptions, mapStudents } from "@/lib/data/students";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الطلاب",
  description: "إدارة حسابات الطلاب وانتسابهم الأكاديمي.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "الطلاب" }];

export default async function AdminStudentsPage() {
  const [snapshot, context] = await Promise.all([
    loadStudentsSnapshot(),
    getViewerContext(),
  ]);

  if (!snapshot) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الطلاب" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const students = mapStudents(snapshot);
  const options = mapStudentFormOptions(snapshot);

  const canCreate = contextHasPermission(context, "students.create");
  const canUpdate = contextHasPermission(context, "students.update");
  const canManageEnrollment = contextHasPermission(context, "students.enrollment.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الطلاب"
        description="عرض وإضافة وتعديل حسابات الطلاب وانتسابهم الأكاديمي، مع سجل أكاديمي تاريخي لا يُحذف."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="متصل بقاعدة البيانات">
        تُقرأ البيانات وتُكتب عبر RLS. لا يظهر لك إلا الطلاب داخل نطاقك. الإضافة تربط حساباً
        مسجّلاً مسبقاً عبر بريده (لا يُنشأ حساب مصادقة من هنا)، والبريد لا يُعرض بعد الربط.
      </Alert>

      <StudentsManager
        students={students}
        options={options}
        canCreate={canCreate}
        canUpdate={canUpdate}
        canManageEnrollment={canManageEnrollment}
      />
    </div>
  );
}
