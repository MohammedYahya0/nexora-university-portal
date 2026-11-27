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
  title: "إدارة الجداول",
  description: "إضافة وتعديل جلسات الجدول الأسبوعي ضمن نطاق تكليف المندوب.",
};

const breadcrumbs = [
  { label: "مساحة المندوب", href: "/delegate" },
  { label: "إدارة الجداول" },
];

export default async function DelegateSchedulesPage() {
  const [academic, courses, schedules, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadSchedulesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !schedules) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الجداول" breadcrumbs={breadcrumbs} />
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
        title="إدارة الجداول"
        description="حصص متكررة لكل طرح ضمن نطاق تكليفك: اليوم والوقت والقاعة ونوع الحصة."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="النطاق والقواعد">
        تظهر لك الجداول المرتبطة بنطاق تكليفك فقط وفق RLS. تمنع القاعدة تعارض نفس القاعة أو نفس
        مجموعة الحضور في اليوم نفسه مع تداخل زمني، وتُبقى الحصة مؤرشفة بدل حذفها نهائياً.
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
