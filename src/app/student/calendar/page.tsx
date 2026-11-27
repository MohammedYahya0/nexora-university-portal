import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AcademicCalendarView } from "@/features/students/academic-calendar-view";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import {
  buildCalendarEntries,
  loadCalendarSnapshot,
  mapCalendarEvents,
  upcomingCalendarEntries,
} from "@/lib/data/calendar";
import { loadCoursesSnapshot, mapCourseOfferings } from "@/lib/data/courses";
import { loadExamsSnapshot, mapExams } from "@/lib/data/exams";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "التقويم الأكاديمي",
  description: "الأحداث الأكاديمية المنشورة ومواعيد الاختبارات ضمن انتساب الطالب.",
};

export default async function StudentCalendarPage() {
  const [academic, courses, calendar, exams] = await Promise.all([
    loadAcademicSnapshot(),
    loadCoursesSnapshot(),
    loadCalendarSnapshot(),
    loadExamsSnapshot(),
  ]);

  if (!academic || !courses || !calendar || !exams) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="التقويم الأكاديمي"
          breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "التقويم الأكاديمي" }]}
        />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const events = mapCalendarEvents(calendar, academic);
  const examRows = mapExams(exams, mapCourseOfferings(courses, academic));
  const entries = buildCalendarEntries(events, examRows);
  const upcoming = upcomingCalendarEntries(entries, new Date().toISOString().slice(0, 10));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="التقويم الأكاديمي"
        description="المواعيد الأكاديمية المنشورة ضمن نطاقك، مع اختباراتك من سجل الاختبارات في مصدرها دون تكرار."
        breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "التقويم الأكاديمي" }]}
      />

      <Alert tone="info" title="التقويم الموحّد">
        تظهر الأحداث المنشورة فقط، ومواعيد الاختبارات قادمة من سجل الاختبارات نفسه. لا تُنشأ
        نسخ مكرّرة من مواعيد الاختبارات في التقويم.
      </Alert>

      <section aria-labelledby="calendar-events" className="flex flex-col gap-3">
        <h2 id="calendar-events" className="text-lg font-bold text-foreground">
          المواعيد القادمة
        </h2>
        <AcademicCalendarView entries={upcoming} />
      </section>
    </div>
  );
}
