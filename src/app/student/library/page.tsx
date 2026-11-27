import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicLibraryView } from "@/features/students/academic-library-view";
import { loadStudentPortal } from "@/lib/data/student-portal";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "مكتبة الملفات",
  description: "مواد المكتبة المتاحة لانتساب الطالب مع تنزيل محمي.",
};

export default async function StudentLibraryPage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="مكتبة الملفات" breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "مكتبة الملفات" }]} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="مكتبة الملفات والمحاضرات"
        description="ابحث وصفِّ مواد المكتبة المتاحة لانتسابك، وحمّلها عبر رابط موقّع قصير العمر."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "مكتبة الملفات" }]}
      />

      <Alert tone="info" title="تنزيل محمي">
        يُنشأ رابط التنزيل على الخادم بعد التحقق من صف المورد ونطاقك، وينتهي بعد دقيقة واحدة. لا
        يُمرَّر مسار التخزين إلى المتصفح، ولا تظهر ملفات مؤرشفة.
      </Alert>

      <AcademicLibraryView resources={data.resources} />
    </div>
  );
}
