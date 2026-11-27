import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicAnnouncementsView } from "@/features/students/academic-announcements-view";
import { loadStudentPortal } from "@/lib/data/student-portal";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الإعلانات",
  description: "الإعلانات المنشورة الموجّهة لانتساب الطالب.",
};

export default async function StudentAnnouncementsPage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الإعلانات" breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الإعلانات" }]} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الإعلانات"
        description="الإعلانات المنشورة التي تُظهرها السياسات ضمن انتسابك الأكاديمي ونطاقك."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الإعلانات" }]}
      />

      <Alert tone="info" title="الإعلانات المنشورة فقط">
        لا تظهر المسودات أو الإعلانات المؤرشفة. الجمهور ونافذة الظهور مُحدَّدان في سجل الإعلان،
        ولا يُضاف إليهما أي تقدير من الواجهة.
      </Alert>

      <AcademicAnnouncementsView announcements={data.announcements} />
    </div>
  );
}
