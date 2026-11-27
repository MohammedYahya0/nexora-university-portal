"use client";

import { StatusBadge } from "@/components/ui/status-badge";
import { CrudManager, type CrudFieldSpec } from "@/features/shared/crud-manager";
import { nextRowId } from "@/features/shared/row-id";
import { dayName, formatClock } from "@/lib/format";
import { sessionTypeLabels, studyDays } from "@/data/mock";
import type { Column } from "@/components/tables/data-table";
import type { Course, ScheduleSlot, SessionType } from "@/types";

export interface SchedulesManagerProps {
  slots: ScheduleSlot[];
  courses: Course[];
}

export function SchedulesManager({ slots, courses }: SchedulesManagerProps) {
  const courseById = new Map(courses.map((course) => [course.id, course]));

  const courseOptions = courses.map((course) => ({
    value: course.id,
    label: `${course.code} — ${course.title}`,
  }));

  const dayOptions = studyDays.map((day) => ({ value: String(day), label: dayName(day) }));

  const typeOptions = (Object.keys(sessionTypeLabels) as SessionType[]).map((key) => ({
    value: key,
    label: sessionTypeLabels[key],
  }));

  const fields: CrudFieldSpec[] = [
    { key: "courseId", label: "المقرر", type: "select", options: courseOptions, required: true },
    { key: "day", label: "اليوم", type: "select", options: dayOptions, required: true },
    { key: "start", label: "وقت البداية", type: "time", ltr: true, required: true },
    { key: "end", label: "وقت النهاية", type: "time", ltr: true, required: true },
    { key: "type", label: "نوع الجلسة", type: "select", options: typeOptions, required: true },
    { key: "hall", label: "القاعة", placeholder: "مثال: قاعة 201", required: true },
  ];

  const columns: Column<ScheduleSlot>[] = [
    {
      key: "course",
      header: "المقرر",
      primary: true,
      cell: (row) => {
        const course = courseById.get(row.courseId);
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground">
              {course?.title ?? "مقرر غير معروف"}
            </span>
            <span className="dir-ltr text-xs text-muted-foreground">{course?.code ?? "—"}</span>
          </div>
        );
      },
    },
    { key: "day", header: "اليوم", cell: (row) => dayName(row.day) },
    {
      key: "time",
      header: "الوقت",
      cell: (row) => (
        <span className="dir-ltr text-xs tabular-nums text-muted-foreground">
          {formatClock(row.start)} — {formatClock(row.end)}
        </span>
      ),
    },
    { key: "hall", header: "القاعة", cell: (row) => row.hall, hiddenOnMobile: true },
    {
      key: "type",
      header: "النوع",
      cell: (row) => (
        <StatusBadge tone={row.type === "lab" ? "accent" : "neutral"} withIcon={false}>
          {sessionTypeLabels[row.type]}
        </StatusBadge>
      ),
    },
  ];

  return (
    <CrudManager<ScheduleSlot>
      initialRows={slots}
      columns={columns}
      fields={fields}
      caption="جدول الجلسات الأسبوعية"
      entityName="جلسة"
      searchText={(row) => {
        const course = courseById.get(row.courseId);
        return [course?.title, course?.code, row.hall, dayName(row.day)]
          .filter(Boolean)
          .join(" ");
      }}
      searchPlaceholder="ابحث بالمقرر أو القاعة أو اليوم…"
      emptyTitle="لا توجد جلسات مجدولة"
      emptyDescription="أضف جلسة جديدة لبناء الجدول الأسبوعي."
      addLabel="إضافة جلسة"
      emptyValues={{
        courseId: courses[0]?.id ?? "",
        day: "0",
        start: "08:00",
        end: "09:30",
        type: "lecture",
        hall: "",
      }}
      toValues={(row) => ({
        courseId: row.courseId,
        day: String(row.day),
        start: row.start,
        end: row.end,
        type: row.type,
        hall: row.hall,
      })}
      fromValues={(values, existing) => ({
        id: existing?.id ?? nextRowId("slot"),
        courseId: values.courseId ?? courses[0]?.id ?? "",
        day: Number(values.day ?? "0"),
        start: values.start ?? "08:00",
        end: values.end ?? "09:30",
        type: (values.type as SessionType) ?? "lecture",
        hall: values.hall ?? "",
      })}
      footnote="الجلسات المعروضة تجريبية، ولا تُنشر إلى أي جدول رسمي في هذه المرحلة."
    />
  );
}
