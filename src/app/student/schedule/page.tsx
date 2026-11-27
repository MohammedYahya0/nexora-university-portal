import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicScheduleView } from "@/features/students/academic-schedule-view";
import { loadStudentPortal } from "@/lib/data/student-portal";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الجدول الدراسي",
  description: "الجدول اليومي والأسبوعي للطالب من حصص أكاديمية حقيقية.",
};

export default async function StudentSchedulePage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الجدول الدراسي" breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الجدول الدراسي" }]} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الجدول الدراسي"
        description="حصصك الأسبوعية كما تُعرض في سجل الجداول المرتبط بانتسابك، مع القاعات ونوع كل حصة."
        breadcrumbs={[
          { label: "مساحة الطالب", href: "/student" },
          { label: "الجدول الدراسي" },
        ]}
      />

      <AcademicScheduleView schedules={data.schedules} offerings={data.offerings} />
    </div>
  );
}
