import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { SchedulesManager } from "@/features/schedules/schedules-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import { loadSchedulesSnapshot, mapSchedules, offeringLabel } from "@/lib/data/schedules";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "الجداول الأسبوعية",
  description: "حصص الجدول الأسبوعية المتكررة للطرح الأكاديمي.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "الجداول الأسبوعية" },
];

export default async function AdminSchedulesPage() {
  const [academic, courses, schedules, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadSchedulesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !schedules) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الجداول الأسبوعية" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const offerings = mapCourseOfferings(courses, academic);
  const rows = mapSchedules(schedules, offerings);
  const offeringOptions = offerings.map((offering) => ({
    id: offering.id,
    label: offeringLabel(offering),
    universityId: offering.universityId,
  }));

  const canManage = contextHasPermission(context, "schedules.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الجداول الأسبوعية"
        description="حصص متكررة لكل طرح: اليوم والوقت والقاعة ونوع الحصة."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="قاعدة منع التعارض">
        تمنع القاعدة تعارض نفس القاعة أو نفس مجموعة الحضور (شعبة/دفعة/تخصص-مستوى) في نفس اليوم مع
        تداخل زمني، ضمن الجامعة نفسها، مع تجاهل الحصص الملغاة والمؤرشفة. الأرشفة تُبقي الحصة بدل
        الحذف النهائي.
      </Alert>

      <SchedulesManager
        rows={rows}
        offerings={offeringOptions}
        canCreate={canManage}
        canUpdate={canManage}
        canArchive={canManage}
      />
    </div>
  );
}
