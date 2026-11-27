"use client";

/**
 * عرض الجدول الأسبوعي للطالب من حصص حقيقية — المرحلة الرابعة (H).
 *
 * يُنتقى يوم اليوم من التاريخ المحلي، ويُعرض كل ما تسمح به RLS من حصص
 * الطرح المرتبط بانتساب الطالب. لا توجد حصص تجريبية ولا أسماء مفترضة.
 */

import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Tabs } from "@/components/navigation/tabs";
import { ScheduleCard } from "@/components/ui/course-card";
import { dayName } from "@/lib/format";
import { sessionTypeLabel } from "@/lib/status-labels";
import type { AcademicCourseOffering, AcademicSchedule } from "@/types/academic";

const STUDY_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

function durationHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  return (((eh ?? 0) * 60 + (em ?? 0) - ((sh ?? 0) * 60 + (sm ?? 0))) / 60);
}

export interface AcademicScheduleViewProps {
  schedules: AcademicSchedule[];
  offerings: AcademicCourseOffering[];
}

export function AcademicScheduleView({ schedules, offerings }: AcademicScheduleViewProps) {
  const offeringById = new Map(offerings.map((offering) => [offering.id, offering]));
  const todayIndex = new Date().getDay();
  const todayRows = schedules
    .filter((row) => row.dayOfWeek === todayIndex)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const totalHours = schedules.reduce(
    (sum, row) => sum + durationHours(row.startTime, row.endTime),
    0,
  );

  function renderSlot(row: AcademicSchedule, level: 2 | 3 = 3) {
    const offering = offeringById.get(row.offeringId);
    return (
      <li key={row.id}>
        <ScheduleCard
          courseCode={offering?.courseCode ?? "—"}
          courseTitle={offering?.courseName ?? row.offeringLabel}
          start={row.startTime}
          end={row.endTime}
          hall={row.room ?? "قاعة لم تحدد"}
          typeLabel={sessionTypeLabel(row.sessionType)}
          level={level}
        />
      </li>
    );
  }

  function dayRows(day: number) {
    return schedules
      .filter((row) => row.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">حصص الأسبوع</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">{schedules.length}</p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">مقررات مجدولة</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {new Set(schedules.map((row) => row.offeringId)).size}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
          <p className="text-xs text-muted-foreground">ساعات أسبوعياً</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
            {Math.round(totalHours)}
          </p>
        </div>
      </div>

      <Tabs
        label="عرض الجدول الدراسي"
        items={[
          {
            id: "today",
            label: "اليوم",
            badge: todayRows.length,
            content: (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  {dayName(todayIndex)} — {todayRows.length} حصص.
                </p>
                {todayRows.length === 0 ? (
                  <EmptyState
                    icon={<CalendarDays />}
                    title="لا حصص في هذا اليوم"
                    description="لا توجد حصص مجدولة اليوم ضمن انتسابك. راجع تبويب الأسبوع للجدول الكامل."
                  />
                ) : (
                  <ul className="flex flex-col gap-2.5">
                    {todayRows.map((row) => renderSlot(row, 2))}
                  </ul>
                )}
              </div>
            ),
          },
          {
            id: "week",
            label: "الأسبوع",
            content: (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {STUDY_DAYS.map((day) => {
                  const rows = dayRows(day);
                  return (
                    <section
                      key={day}
                      aria-label={`جدول ${dayName(day)}`}
                      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-foreground">{dayName(day)}</h2>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {rows.length} حصص
                        </span>
                      </div>
                      {rows.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                          لا حصص مجدولة.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2.5">
                          {rows.map((row) => renderSlot(row))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
