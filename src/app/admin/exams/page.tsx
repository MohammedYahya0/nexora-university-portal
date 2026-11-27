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
  overviewFromExams,
} from "@/lib/data/exams";
import { offeringLabel } from "@/lib/data/schedules";
import { formatNumber } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "إدارة الاختبارات",
  description: "إنشاء اختبارات مرتبطة بالطرح وتعديلها وإلغاؤها وأرشفتها مع تنبيهات تعارض غير حاجزة.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "الاختبارات" },
];

export default async function AdminExamsPage() {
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
  const overview = overviewFromExams(rows);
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
        description="اربط كل اختبار بطرح صحيح، وحدّد نوعه وتاريخه ووقته ومكانه. الجمهور الأكاديمي يُستنتَج من الطرح."
        breadcrumbs={breadcrumbs}
        meta={<span className="text-xs text-muted-foreground">{formatNumber(overview.total)} اختبار</span>}
      />

      <Alert tone="info" title="إدارة بيانات المواعيد فقط">
        هذه الواجهة لإدارة مواعيد الاختبارات وعرضها، لا امتحانات إلكترونية ولا تصحيح ولا درجات.
        الإلغاء والأرشفة تغيير حالة دون حذف نهائي، وكشف التعارض تنبيه غير حاجز.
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
