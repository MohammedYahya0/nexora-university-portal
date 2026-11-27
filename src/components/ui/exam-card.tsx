import { createElement } from "react";
import { CalendarDays, Clock, DoorOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";
import { formatClock, formatDate, formatWeekday } from "@/lib/format";
import type { Exam, ExamStatus } from "@/types";
import { StatusBadge, examStatusTone } from "./status-badge";
import { examStatusLabels, examTypeLabels } from "@/data/mock/exams";

export interface ExamCardProps {
  exam: Exam;
  courseCode: string;
  courseTitle: string;
  className?: string;
  /** مستوى عنوان الاختبار. الافتراضي `3`؛ استخدم `2` في صفحات القوائم. */
  level?: HeadingLevel;
}

export function ExamCard({ exam, courseCode, courseTitle, className, level = 3 }: ExamCardProps) {
  const isToday = exam.status === "today";

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-card)] border bg-card p-4 shadow-card",
        isToday ? "border-danger/40" : "border-border",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="dir-ltr text-xs font-semibold tabular-nums text-muted-foreground">
            {courseCode}
          </span>
          {createElement(
            headingTag(level),
            { className: "text-sm font-semibold leading-snug text-foreground" },
            courseTitle,
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StatusBadge tone="neutral">{examTypeLabels[exam.type]}</StatusBadge>
          <StatusBadge tone={examStatusTone[exam.status] ?? ("neutral" as const)}>
            {examStatusLabels[exam.status as ExamStatus]}
          </StatusBadge>
        </div>
      </div>

      <p className="text-sm text-foreground">{exam.title}</p>

      <dl className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">التاريخ</dt>
          <CalendarDays className="size-3.5" aria-hidden="true" />
          <dd>
            <time dateTime={exam.date}>{formatDate(exam.date)}</time>
            <span className="mx-1">·</span>
            {formatWeekday(exam.date)}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">وقت البداية</dt>
          <Clock className="size-3.5" aria-hidden="true" />
          <dd className="tabular-nums">{formatClock(exam.start)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">المدة</dt>
          <Clock className="size-3.5" aria-hidden="true" />
          <dd>{exam.durationMinutes} دقيقة</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">القاعة</dt>
          <DoorOpen className="size-3.5" aria-hidden="true" />
          <dd>{exam.hall}</dd>
        </div>
      </dl>
    </article>
  );
}
