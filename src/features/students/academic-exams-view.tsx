/**
 * عرض اختبارات الطالب من بيانات أكاديمية حقيقية — المرحلة الرابعة (G).
 *
 * المكوّن يعرض ما تسمح به RLS فقط؛ لا بيانات تجريبية ولا تنبيهات وهمية.
 * يفصل «القادمة» عن «السابقة/المنتهية» دون أي تعديل على حالة الاختبار.
 */

import { CalendarDays, Clock, DoorOpen } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Tabs } from "@/components/navigation/tabs";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { formatClock, formatDate, formatWeekday } from "@/lib/format";
import type { AcademicExam } from "@/types/academic";

function timeLabel(exam: AcademicExam): string {
  if (!exam.startTime) return "الوقت لم يحدد";
  const end = exam.endTime ? ` – ${formatClock(exam.endTime)}` : "";
  return `${formatClock(exam.startTime)}${end}`;
}

function ExamItemCard({ exam }: { exam: AcademicExam }) {
  return (
    <article className="flex flex-col gap-3 rounded-[var(--radius-card)] border bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-bold text-foreground">
            {exam.title ?? `اختبار ${exam.typeLabel}`}
          </h3>
          <p className="text-xs text-muted-foreground">
            {exam.courseCode} — {exam.courseName}
          </p>
        </div>
        <AcademicStatusBadge status={exam.status} />
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <CalendarDays aria-hidden="true" className="size-4" />
          <span className="dir-ltr">{formatDate(exam.examDate)}</span>
          <span>({formatWeekday(exam.examDate)})</span>
        </li>
        <li className="flex items-center gap-1.5">
          <Clock aria-hidden="true" className="size-4" />
          <span className="dir-ltr">{timeLabel(exam)}</span>
        </li>
        <li className="flex items-center gap-1.5">
          <DoorOpen aria-hidden="true" className="size-4" />
          <span>{exam.location ?? "المكان لم يحدد"}</span>
        </li>
        {exam.durationMinutes != null && <li>المدة: {exam.durationMinutes} دقيقة</li>}
        <li>النوع: {exam.typeLabel}</li>
      </ul>

      {exam.notes && <p className="text-xs leading-relaxed text-muted-foreground">{exam.notes}</p>}
    </article>
  );
}

function renderList(items: AcademicExam[], emptyTitle: string, emptyDescription: string) {
  if (items.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {items.map((exam) => (
        <li key={exam.id}>
          <ExamItemCard exam={exam} />
        </li>
      ))}
    </ul>
  );
}

export function AcademicExamsView({
  upcoming,
  past,
}: {
  upcoming: AcademicExam[];
  past: AcademicExam[];
}) {
  return (
    <Tabs
      label="عرض الاختبارات"
      items={[
        {
          id: "upcoming",
          label: "القادمة",
          badge: upcoming.length,
          content: renderList(
            upcoming,
            "لا اختبارات قادمة",
            "لا توجد اختبارات مجدولة ضمن انتسابك الأكاديمي حالياً.",
          ),
        },
        {
          id: "past",
          label: "السابقة",
          badge: past.length,
          content: renderList(
            past,
            "لا اختبارات سابقة",
            "ستظهر هنا الاختبارات التي انتهت أو أُلغيت ضمن انتسابك.",
          ),
        },
      ]}
    />
  );
}
