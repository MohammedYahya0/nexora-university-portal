import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { CoursesManager } from "@/features/courses/courses-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourses } from "@/lib/data/courses";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "المقررات",
  description: "إدارة المقررات وربطها بالجامعات والكليات والتخصصات.",
};

const breadcrumbs = [{ label: "لوحة الإدارة", href: "/admin" }, { label: "المقررات" }];

export default async function AdminCoursesPage() {
  const [academic, courses, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة المقررات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapCourses(courses, academic);
  const universities = academic.universities.map((row) => ({
    id: row.id,
    name: row.name,
  }));
  const colleges = academic.colleges.map((row) => ({
    id: row.id,
    name: row.name,
    universityId: row.university_id,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة المقررات"
        description="عرّف المقرر مرة واحدة (رمز، اسم، ساعات)، ثم اربطه بالتخصصات والمستويات من صفحة «الربط الأكاديمي»."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="كيف يعمل ربط المقرر؟">
        المقرر يُعرَّف مرة واحدة. ربطه بالتخصص/المستوى يحدّد من يراه من الطلاب، والطرح
        (في صفحة «الطرح الأكاديمي») يحدّد السنة والفصل والدفعة والشعبة. الأرشفة تُبقي التاريخ
        بدل الحذف النهائي.
      </Alert>

      <CoursesManager
        rows={rows}
        universities={universities}
        colleges={colleges}
        canCreate={contextHasPermission(context, "courses.manage")}
        canUpdate={contextHasPermission(context, "courses.manage")}
        canArchive={contextHasPermission(context, "courses.manage")}
      />
    </div>
  );
}
