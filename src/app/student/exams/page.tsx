import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicExamsView } from "@/features/students/academic-exams-view";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import { loadExamsSnapshot, mapExams, upcomingExams } from "@/lib/data/exams";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الاختبارات",
  description: "مواعيد الاختبارات المرتبطة بانتساب الطالب الأكاديمي.",
};

export default async function StudentExamsPage() {
  const [academic, courses, exams] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadExamsSnapshot(),
  ]);

  if (!academic || !courses || !exams) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="الاختبارات"
          breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الاختبارات" }]}
        />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const rows = mapExams(exams, mapCourseOfferings(courses, academic));
  const upcoming = upcomingExams(rows, today);
  const upcomingIds = new Set(upcoming.map((exam) => exam.id));
  const past = rows
    .filter((exam) => !upcomingIds.has(exam.id))
    .sort(
      (a, b) =>
        b.examDate.localeCompare(a.examDate) ||
        (b.startTime ?? "").localeCompare(a.startTime ?? ""),
    );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="الاختبارات"
        description="تابع مواعيد اختباراتك كما تظهر في سجلات الجامعة ضمن انتسابك الأكاديمي."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "الاختبارات" }]}
      />

      <AcademicExamsView upcoming={upcoming} past={past} />
    </div>
  );
}
