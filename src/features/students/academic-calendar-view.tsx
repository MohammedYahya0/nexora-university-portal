/**
 * عرض التقويم الموحّد للطالب — المرحلة الرابعة (G).
 *
 * يعرض أحداث التقويم المنشورة (كما تسمح RLS) مع مواعيد الاختبارات من مصدرها
 * `exams` في جدول زمني واحد. لا تُكرَّر مواعيد الاختبارات في جدول التقويم،
 * والمكوّن لا يُظهر أي بيانات تجريبية.
 */

import type { ReactNode } from "react";
import {
  CalendarClock,
  CalendarRange,
  CircleDot,
  Flag,
  GraduationCap,
  TriangleExclamationPoint,
} from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { formatDate, formatWeekday } from "@/lib/format";
import type { CalendarEntry } from "@/types/academic";

function toneOf(entry: CalendarEntry): StatusTone {
  if (entry.source === "exam" || entry.eventType === "exam_period") return "danger";
  switch (entry.eventType) {
    case "registration":
      return "info";
    case "holiday":
      return "success";
    case "semester_start":
    case "semester_end":
      return "primary";
    case "event":
      return "warning";
    default:
      return "neutral";
  }
}

function iconOf(entry: CalendarEntry): ReactNode {
  if (entry.source === "exam" || entry.eventType === "exam_period") {
    return <TriangleExclamationPoint aria-hidden="true" />;
  }
  switch (entry.eventType) {
    case "registration":
      return <GraduationCap aria-hidden="true" />;
    case "holiday":
      return <CalendarRange aria-hidden="true" />;
    case "semester_start":
    case "semester_end":
      return <CalendarClock aria-hidden="true" />;
    case "event":
      return <Flag aria-hidden="true" />;
    default:
      return <CircleDot aria-hidden="true" />;
  }
}

export function AcademicCalendarView({ entries }: { entries: CalendarEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        title="لا توجد مواعيد في التقويم"
        description="لا توجد أحداث تقويم منشورة أو اختبارات مجدولة ضمن انتسابك الأكاديمي حالياً."
      />
    );
  }

  return (
    <ol className="relative flex flex-col gap-4 border-s-2 border-border ps-5">
      {entries.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -start-[27px] top-1.5 flex size-4 items-center justify-center rounded-full border-2 border-border bg-card"
          >
            <CircleDot className="size-2.5 text-accent" />
          </span>

          <article className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">{entry.title}</h3>
              <StatusBadge tone={toneOf(entry)} icon={iconOf(entry)}>
                {entry.typeLabel}
              </StatusBadge>
            </div>

            {entry.description && (
              <p className="text-sm leading-relaxed text-muted-foreground">{entry.description}</p>
            )}

            <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">التاريخ</dt>
                <CalendarRange className="size-3.5" aria-hidden="true" />
                <dd>
                  <time dateTime={entry.startsAt}>{formatDate(entry.startsAt)}</time>
                  <span className="mx-1">·</span>
                  {formatWeekday(entry.startsAt)}
                  {entry.allDay ? " · طوال اليوم" : ""}
                </dd>
              </div>
              {entry.endsAt && (
                <div className="flex items-center gap-1.5">
                  <dt className="sr-only">تاريخ النهاية</dt>
                  <dd>
                    حتى <time dateTime={entry.endsAt}>{formatDate(entry.endsAt)}</time>
                  </dd>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <dt className="sr-only">النطاق</dt>
                <dd>{entry.scopeSummary}</dd>
              </div>
            </dl>
          </article>
        </li>
      ))}
    </ol>
  );
}
