"use client";

import { StatusBadge, examStatusTone } from "@/components/ui/status-badge";
import { CrudManager, type CrudFieldSpec } from "@/features/shared/crud-manager";
import { nextRowId } from "@/features/shared/row-id";
import { formatClock, formatDate } from "@/lib/format";
import { examStatusLabels, examTypeLabels } from "@/data/mock";
import type { Column } from "@/components/tables/data-table";
import type { Course, Exam, ExamStatus, ExamType } from "@/types";

export interface ExamsManagerProps {
  exams: Exam[];
  courses: Course[];
}

const typeKeys = Object.keys(examTypeLabels) as ExamType[];
const statusKeys = Object.keys(examStatusLabels) as ExamStatus[];

export function ExamsManager({ exams, courses }: ExamsManagerProps) {
  const courseById = new Map(courses.map((course) => [course.id, course]));

  const fields: CrudFieldSpec[] = [
    {
      key: "courseId",
      label: "المقرر",
      type: "select",
      required: true,
      options: courses.map((course) => ({
        value: course.id,
        label: `${course.code} — ${course.title}`,
      })),
    },
    { key: "title", label: "عنوان الاختبار", required: true, fullWidth: true },
    {
      key: "type",
      label: "نوع الاختبار",
      type: "select",
      required: true,
      options: typeKeys.map((key) => ({ value: key, label: examTypeLabels[key] })),
    },
    { key: "date", label: "التاريخ", type: "date", ltr: true, required: true },
    { key: "start", label: "وقت البداية", type: "time", ltr: true, required: true },
    { key: "durationMinutes", label: "المدة (دقيقة)", type: "number", ltr: true, required: true },
    { key: "hall", label: "القاعة", required: true },
    {
      key: "status",
      label: "الحالة",
      type: "select",
      required: true,
      options: statusKeys.map((key) => ({ value: key, label: examStatusLabels[key] })),
    },
  ];

  const columns: Column<Exam>[] = [
    {
      key: "title",
      header: "الاختبار",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
          <span className="dir-ltr text-xs text-muted-foreground">
            {courseById.get(row.courseId)?.code ?? "—"}
          </span>
        </div>
      ),
    },
    {
      key: "type",
      header: "النوع",
      cell: (row) => (
        <StatusBadge tone="neutral" withIcon={false}>
          {examTypeLabels[row.type]}
        </StatusBadge>
      ),
    },
    {
      key: "date",
      header: "التاريخ",
      cell: (row) => <span className="text-xs text-muted-foreground">{formatDate(row.date)}</span>,
    },
    {
      key: "start",
      header: "الوقت",
      cell: (row) => (
        <span className="dir-ltr text-xs tabular-nums text-muted-foreground">
          {formatClock(row.start)}
        </span>
      ),
    },
    {
      key: "durationMinutes",
      header: "المدة",
      align: "end",
      cell: (row) => <span className="tabular-nums">{row.durationMinutes} د</span>,
      hiddenOnMobile: true,
    },
    { key: "hall", header: "القاعة", cell: (row) => row.hall, hiddenOnMobile: true },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => (
        <StatusBadge tone={examStatusTone[row.status] ?? "neutral"} withIcon={false}>
          {examStatusLabels[row.status]}
        </StatusBadge>
      ),
    },
  ];

  return (
    <CrudManager<Exam>
      initialRows={exams}
      columns={columns}
      fields={fields}
      caption="اختبارات المندوب"
      entityName="اختبار"
      searchText={(row) => {
        const course = courseById.get(row.courseId);
        return [row.title, row.hall, course?.code, course?.title].filter(Boolean).join(" ");
      }}
      searchPlaceholder="ابحث في الاختبارات…"
      emptyTitle="لا توجد اختبارات"
      emptyDescription="أضف اختباراً جديداً لمستوى تكليفك."
      addLabel="إضافة اختبار"
      emptyValues={{
        courseId: courses[0]?.id ?? "",
        title: "",
        type: "midterm",
        date: "2026-11-15",
        start: "08:00",
        durationMinutes: "120",
        hall: "",
        status: "upcoming",
      }}
      toValues={(row) => ({
        courseId: row.courseId,
        title: row.title,
        type: row.type,
        date: row.date,
        start: row.start,
        durationMinutes: String(row.durationMinutes),
        hall: row.hall,
        status: row.status,
      })}
      fromValues={(values, existing) => ({
        id: existing?.id ?? nextRowId("exm"),
        courseId: values.courseId ?? courses[0]?.id ?? "",
        title: values.title ?? "",
        type: (values.type as ExamType) ?? "midterm",
        date: values.date ?? "2026-11-15",
        start: values.start ?? "08:00",
        durationMinutes: Number(values.durationMinutes ?? "120") || 0,
        hall: values.hall ?? "",
        status: (values.status as ExamStatus) ?? "upcoming",
      })}
      footnote="جدولة الاختبارات فعلياً غير مفعّلة في هذه المرحلة؛ المواعيد معروضة للتصميم فقط."
    />
  );
}
