import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { CalendarManager, type CalendarScopeOptions } from "@/features/exams-calendar/calendar-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import {
  buildCalendarEntries,
  loadCalendarSnapshot,
  mapCalendarEvents,
  overviewFromCalendar,
} from "@/lib/data/calendar";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import { loadExamsSnapshot, mapExams } from "@/lib/data/exams";
import { formatDate, formatNumber } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "التقويم الأكاديمي",
  description: "إنشاء أحداث التقويم ونشرها وإدارتها ضمن النطاق الأكاديمي.",
};

const breadcrumbs = [
  { label: "لوحة الإدارة", href: "/admin" },
  { label: "التقويم الأكاديمي" },
];

export default async function AdminCalendarPage() {
  const [academic, courses, calendar, exams, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadCalendarSnapshot(),
    loadExamsSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !courses || !calendar || !exams) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="التقويم الأكاديمي" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const eventRows = mapCalendarEvents(calendar, academic);
  const overview = overviewFromCalendar(eventRows);
  const examRows = mapExams(exams, mapCourseOfferings(courses, academic));
  // مواعيد الاختبارات تُقرأ من مصدرها ولا تُكرَّر كأحداث تقويم؛ تُعرض هنا للعلم فقط.
  const examEntries = buildCalendarEntries([], examRows).filter((entry) => entry.source === "exam");

  const scopeOptions: CalendarScopeOptions = {
    universities: academic.universities.map((row) => ({ value: row.id, label: row.name })),
    academicYears: academic.academicYears.map((row) => ({
      value: row.id,
      label: row.label,
      parentId: row.university_id,
    })),
    semesters: academic.semesters.map((row) => ({
      value: row.id,
      label: row.label,
      parentId: row.academic_year_id,
    })),
    colleges: academic.colleges.map((row) => ({
      value: row.id,
      label: row.name,
      parentId: row.university_id,
    })),
    majors: academic.majors.map((row) => ({
      value: row.id,
      label: row.name,
      parentId: row.college_id,
    })),
    levels: academic.levels.map((row) => ({
      value: row.id,
      label: row.name,
      parentId: row.major_id,
    })),
    cohorts: academic.cohorts.map((row) => ({
      value: row.id,
      label: row.name,
      parentId: row.level_id,
    })),
  };

  const canManage = contextHasPermission(context, "calendar.manage");
  const canPublish = contextHasPermission(context, "calendar.publish");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="التقويم الأكاديمي"
        description="أنشئ أحداث بداية الفصل والإجازات وفترات الاختبارات والتسجيل والفعاليات، ثم انشرها ضمن نطاقها."
        breadcrumbs={breadcrumbs}
        meta={
          <span className="text-xs text-muted-foreground">
            {formatNumber(overview.total)} حدث · {formatNumber(overview.published)} منشور
          </span>
        }
      />

      <Alert tone="info" title="النشر منفصل عن الإنشاء">
        يُنشأ الحدث كمسودة دائماً، ثم يُنشر بصلاحية `calendar.publish` فيصبح مرئياً للطلاب ضمن
        نطاقه. مواعيد الاختبارات لا تُكرَّر هنا؛ تُعرض من مصدرها في التقويم الموحّد للطالب.
      </Alert>

      <CalendarManager
        rows={eventRows}
        scopeOptions={scopeOptions}
        canCreate={canManage}
        canUpdate={canManage}
        canArchive={canManage}
        canPublish={canPublish}
      />

      <section className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">مواعيد الاختبارات في التقويم (للعلم)</h2>
          <Link href="/admin/exams" className="text-xs text-accent hover:underline">
            إدارة الاختبارات ←
          </Link>
        </div>
        <p className="text-xs text-muted-foreground">
          هذه المواعيد من جدول الاختبارات نفسه، تُعرض هنا دون إنشاء صفوف مكرّرة في التقويم.
        </p>
        {examEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا توجد اختبارات مجدولة حالياً.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {examEntries.slice(0, 12).map((entry) => (
              <li key={entry.id} className="rounded-[var(--radius-control)] border border-border p-3">
                <p className="text-sm font-semibold text-foreground">{entry.title}</p>
                <p className="text-xs text-muted-foreground">{entry.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatDate(entry.startsAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
