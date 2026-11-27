import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { ResourcesManager } from "@/features/library/resources-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourses, mapCourseOfferings } from "@/lib/data/courses";
import { loadResourcesSnapshot, mapResources } from "@/lib/data/resources";
import { offeringLabel } from "@/lib/data/schedules";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "إدارة الملفات والمحاضرات",
  description: "إضافة وتعديل المحاضرات والملفات المرتبطة بمقررات نطاق تكليف المندوب.",
};

const breadcrumbs = [
  { label: "مساحة المندوب", href: "/delegate" },
  { label: "الملفات والمحاضرات" },
];

export default async function DelegateResourcesPage() {
  const [academic, courses, resources, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadResourcesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !resources) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="الملفات والمحاضرات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const courseRows = mapCourses(courses, academic);
  const offeringRows = mapCourseOfferings(courses, academic);
  const rows = mapResources(resources, academic, courseRows, offeringRows);

  const collegeUniversity = new Map(academic.colleges.map((row) => [row.id, row.university_id]));

  const universities = academic.universities.map((row) => ({ id: row.id, name: row.name }));
  const courseOptions = courseRows.map((row) => ({
    id: row.id,
    label: `${row.nameAr} (${row.code})`,
    universityId: row.universityId,
  }));
  const offeringOptions = offeringRows.map((row) => ({
    id: row.id,
    label: offeringLabel(row),
    universityId: row.universityId,
    courseId: row.courseId,
  }));
  const majors = academic.majors.map((row) => ({
    id: row.id,
    name: row.name,
    universityId: collegeUniversity.get(row.college_id) ?? "",
  }));
  const levels = academic.levels.map((row) => ({ id: row.id, name: row.name, majorId: row.major_id }));
  const cohorts = academic.cohorts.map((row) => ({ id: row.id, name: row.name, levelId: row.level_id }));
  const sections = academic.sections.map((row) => ({
    id: row.id,
    name: `شعبة ${row.code}`,
    cohortId: row.cohort_id,
  }));

  const canManage = contextHasPermission(context, "library.manage");
  const canDownload = contextHasPermission(context, "library.read");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الملفات والمحاضرات"
        description="ارفع المواد واربطها بالطرح أو المقرر أو النطاق الأكاديمي ضمن تكليفك، ثم تُتاح للطلاب المستهدفين للتنزيل المحمي."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="كيف تعمل المكتبة؟">
        الملف يُخزَّن في حاوية خاصة (لا رابط عام)، وبياناته في قاعدة البيانات. التنزيل عبر رابط
        موقّع قصير العمر يُولَّد على الخادم بعد التحقق من الصلاحية والنطاق. البيانات المعروضة
        مقيّدة بـRLS، والأرشفة تغيّر الحالة دون حذف نهائي.
      </Alert>

      <ResourcesManager
        rows={rows}
        universities={universities}
        courses={courseOptions}
        offerings={offeringOptions}
        majors={majors}
        levels={levels}
        cohorts={cohorts}
        sections={sections}
        canCreate={canManage}
        canArchive={canManage}
        canDownload={canDownload}
      />
    </div>
  );
}
