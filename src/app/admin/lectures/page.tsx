import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { LecturesManager } from "@/features/schedules/lectures-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import {
  loadSchedulesSnapshot,
  mapLectures,
  mapSchedules,
  offeringLabel,
} from "@/lib/data/schedules";
import { dayName, formatClock } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "المحاضرات المؤرّخة",
  description: "المحاضرات المؤرّخة للطرح الأكاديمي، مع ربط اختياري بحصة أسبوعية.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "المحاضرات" },
];

export default async function AdminLecturesPage() {
  const [academic, courses, schedules, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadSchedulesSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !schedules) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة المحاضرات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const offerings = mapCourseOfferings(courses, academic);
  const rows = mapLectures(schedules, offerings);
  const offeringOptions = offerings.map((offering) => ({
    id: offering.id,
    label: offeringLabel(offering),
    universityId: offering.universityId,
  }));
  const scheduleOptions = mapSchedules(schedules, offerings).map((schedule) => ({
    id: schedule.id,
    offeringId: schedule.offeringId,
    label: `${dayName(schedule.dayOfWeek)} ${formatClock(schedule.startTime)}–${formatClock(schedule.endTime)}`,
  }));

  const canManage = contextHasPermission(context, "schedules.manage");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة المحاضرات"
        description="محاضرات مؤرّخة لكل طرح، مع إمكانية ربطها بحصة أسبوعية من الطرح نفسه."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="قاعدة الربط">
        عند ربط محاضرة بحصة، يجب أن تنتمي الحصة إلى الطرح نفسه؛ يُتحقق من ذلك في الواجهة والخادم،
        وتفرضه القاعدة أيضاً. الأرشفة تُبقي المحاضرة بدل الحذف النهائي.
      </Alert>

      <LecturesManager
        rows={rows}
        offerings={offeringOptions}
        schedules={scheduleOptions}
        canCreate={canManage}
        canUpdate={canManage}
        canArchive={canManage}
      />
    </div>
  );
}
