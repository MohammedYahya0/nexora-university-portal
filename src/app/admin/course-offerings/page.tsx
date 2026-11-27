import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { CourseOfferingsManager } from "@/features/courses/course-offerings-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الطرح الأكاديمي",
  description: "طرح المقررات للسنة والفصل والتخصص والمستوى والدفعة والشعبة.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "الطرح الأكاديمي" },
];

export default async function AdminCourseOfferingsPage() {
  const [academic, courses, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الطرح الأكاديمي" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapCourseOfferings(courses, academic);

  const courseOptions = courses.courses.map((row) => ({
    id: row.id,
    label: `${row.name_ar} (${row.code})`,
    universityId: row.university_id,
  }));
  const colleges = academic.colleges.map((row) => ({
    id: row.id,
    name: row.name,
    universityId: row.university_id,
  }));
  const majors = academic.majors.map((row) => ({
    id: row.id,
    name: row.name,
    collegeId: row.college_id,
  }));
  const levels = academic.levels.map((row) => ({
    id: row.id,
    name: row.name,
    majorId: row.major_id,
  }));
  const cohorts = academic.cohorts.map((row) => ({
    id: row.id,
    name: row.name,
    levelId: row.level_id,
  }));
  const sections = academic.sections.map((row) => ({
    id: row.id,
    code: row.code,
    cohortId: row.cohort_id,
  }));
  const years = academic.academicYears.map((row) => ({
    id: row.id,
    label: row.label,
    universityId: row.university_id,
  }));
  const semesters = academic.semesters.map((row) => ({
    id: row.id,
    label: row.label,
    academicYearId: row.academic_year_id,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الطرح الأكاديمي"
        description="اطرح المقرر لسنة وفصل محددين، وربطه بتخصص/مستوى، مع دفعة وشعبة اختياريتين."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="قاعدة الاتساق">
        يُشتق خادمياً من المقرر: الجامعة، ومن التخصص: الكلية. يُتحقق أيضاً من أن المستوى يتبع
        التخصص، والدفعة تتبع المستوى، والشعبة تتبع الدفعة، والسنة تتبع جامعة المقرر، والفصل يتبع
        السنة. الأرشفة تُبقي الطرح بدل الحذف النهائي.
      </Alert>

      <CourseOfferingsManager
        rows={rows}
        courses={courseOptions}
        colleges={colleges}
        majors={majors}
        levels={levels}
        cohorts={cohorts}
        sections={sections}
        years={years}
        semesters={semesters}
        canCreate={contextHasPermission(context, "courses.manage")}
        canUpdate={contextHasPermission(context, "courses.manage")}
        canArchive={contextHasPermission(context, "courses.manage")}
      />
    </div>
  );
}
