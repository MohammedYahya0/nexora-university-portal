import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { ExamsManager } from "@/features/exams-calendar/exams-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import {
  detectExamConflicts,
  loadExamsSnapshot,
  mapExams,
} from "@/lib/data/exams";
import { offeringLabel } from "@/lib/data/schedules";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "إدارة الاختبارات",
  description: "إضافة وتعديل مواعيد الاختبارات ضمن نطاق تكليف المندوب.",
};

const breadcrumbs = [
  { label: "مساحة المندوب", href: "/delegate" },
  { label: "إدارة الاختبارات" },
];

export default async function DelegateExamsPage() {
  const [academic, courses, exams, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadExamsSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !exams) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الاختبارات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const offerings = mapCourseOfferings(courses, academic);
  const rows = mapExams(exams, offerings);
  const conflicts = detectExamConflicts(rows);
  const offeringOptions = offerings.map((offering) => ({
    id: offering.id,
    label: offeringLabel(offering),
    universityId: offering.universityId,
  }));

  const canManage = contextHasPermission(context, "exams.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الاختبارات"
        description="اربط كل اختبار بطرح ضمن نطاقك، وحدّد نوعه وتاريخه ووقته ومكانه. الجمهور يُستنتَج من الطرح."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="إدارة بيانات المواعيد فقط">
        هذه الواجهة لإدارة مواعيد الاختبارات وعرضها ضمن نطاق تكليفك، لا امتحانات إلكترونية ولا
        تصحيح ولا درجات. الإلغاء والأرشفة تغيير حالة دون حذف نهائي، وكشف التعارض تنبيه غير حاجز.
      </Alert>

      <ExamsManager
        rows={rows}
        offerings={offeringOptions}
        conflicts={conflicts}
        canCreate={canManage}
        canUpdate={canManage}
        canArchive={canManage}
        canCancel={canManage}
      />
    </div>
  );
}
