import type { Metadata } from "next";
import { BookOpen, GraduationCap, Layers } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { AcademicCourseView } from "@/features/students/academic-course-view";
import { loadStudentPortal } from "@/lib/data/student-portal";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "المقررات",
  description: "مقررات الطالب ضمن انتسابه الأكاديمي المعتمد.",
};

export default async function StudentCoursesPage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="المقررات" breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "المقررات" }]} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const { affiliation, courseItems } = data;
  const totalCredits = courseItems.reduce((sum, course) => sum + (course.creditHours ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="المقررات"
        description="المقررات المنشورة للطرح المرتبط بانتسابك، مع اسم المحاضر والساعات المعتمدة."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "المقررات" }]}
        meta={
          <StatusBadge tone="primary" withIcon={false}>
            {affiliation.levelName} — {affiliation.majorName}
          </StatusBadge>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="عدد المقررات"
          value={String(courseItems.length)}
          hint="الفصل الحالي"
          icon={<BookOpen aria-hidden="true" />}
        />
        <StatCard
          label="الساعات المعتمدة"
          value={String(totalCredits)}
          hint="إجمالي المقررات الظاهرة"
          icon={<GraduationCap aria-hidden="true" />}
        />
        <StatCard
          label="المستوى"
          value={affiliation.levelName.replace("المستوى ", "")}
          hint={affiliation.majorName}
          icon={<Layers aria-hidden="true" />}
        />
      </div>

      <Alert tone="info" title="مصدر البيانات">
        المقررات والمحاضرون معروضون من سجل الطرح الأكاديمي المرتبط بانتسابك. لا توجد أسماء أو
        بيانات تجريبية في هذه القائمة.
      </Alert>

      <AcademicCourseView courses={courseItems} />
    </div>
  );
}
