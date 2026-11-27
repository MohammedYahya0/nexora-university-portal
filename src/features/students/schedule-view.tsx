"use client";

import { CalendarDays, Clock, Layers } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Tabs } from "@/components/navigation/tabs";
import { ScheduleCard } from "@/components/ui/course-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { dayName } from "@/lib/format";
import type { HeadingLevel } from "@/lib/heading";
import { sessionTypeLabel } from "@/lib/status-labels";
import type { Course, ScheduleSlot } from "@/types";

export interface ScheduleViewProps {
  slots: ScheduleSlot[];
  courses: Course[];
  studyDays: readonly number[];
  todayIndex: number;
}

function durationHours(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const minutes = (eh ?? 0) * 60 + (em ?? 0) - ((sh ?? 0) * 60 + (sm ?? 0));
  return minutes / 60;
}

export function ScheduleView({ slots, courses, studyDays, todayIndex }: ScheduleViewProps) {
  const courseById = new Map(courses.map((course) => [course.id, course]));
  const todaySlots = slots
    .filter((slot) => slot.day === todayIndex)
    .sort((a, b) => a.start.localeCompare(b.start));

  const totalHours = slots.reduce((sum, slot) => sum + durationHours(slot.start, slot.end), 0);
  const distinctCourses = new Set(slots.map((slot) => slot.courseId)).size;

  function renderSlot(slot: ScheduleSlot, level: HeadingLevel = 3) {
    const course = courseById.get(slot.courseId);
    return (
      <li key={slot.id}>
        <ScheduleCard
          courseCode={course?.code ?? "—"}
          courseTitle={course?.title ?? "مقرر غير معروف"}
          start={slot.start}
          end={slot.end}
          hall={slot.hall}
          typeLabel={sessionTypeLabel(slot.type)}
          colorKey={course?.colorKey}
          level={level}
        />
      </li>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="محاضرات الأسبوع" value={String(slots.length)} icon={<CalendarDays aria-hidden="true" />} />
        <StatCard label="المقررات المجدولة" value={String(distinctCourses)} icon={<Layers aria-hidden="true" />} />
        <StatCard
          label="مجموع الساعات"
          value={String(Math.round(totalHours))}
          hint="ساعة أسبوعياً (تقديري)"
          icon={<Clock aria-hidden="true" />}
        />
      </div>

      <Tabs
        label="عرض الجدول الدراسي"
        items={[
          {
            id: "today",
            label: "اليوم",
            badge: todaySlots.length,
            content: (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted-foreground">
                  {dayName(todayIndex)} — {todaySlots.length} محاضرات.
                </p>
                {todaySlots.length === 0 ? (
                  <EmptyState
                    icon={<CalendarDays />}
                    title="لا محاضرات في هذا اليوم"
                    description="لا توجد محاضرات مجدولة اليوم. راجع تبويب الأسبوع للاطلاع على الجدول الكامل."
                  />
                ) : (
                  <ul className="flex flex-col gap-2.5">
                    {todaySlots.map((slot) => renderSlot(slot, 2))}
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
                {studyDays.map((day) => {
                  const daySlots = slots
                    .filter((slot) => slot.day === day)
                    .sort((a, b) => a.start.localeCompare(b.start));

                  return (
                    <section
                      key={day}
                      aria-label={`جدول ${dayName(day)}`}
                      className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-semibold text-foreground">{dayName(day)}</h2>
                        <StatusBadge tone={day === todayIndex ? "accent" : "neutral"} withIcon={false}>
                          {daySlots.length} محاضرات
                        </StatusBadge>
                      </div>

                      {daySlots.length === 0 ? (
                        <p className="py-4 text-center text-xs text-muted-foreground">
                          لا محاضرات مجدولة.
                        </p>
                      ) : (
                        <ul className="flex flex-col gap-2.5">
                          {daySlots.map((slot) => renderSlot(slot, 3))}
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
