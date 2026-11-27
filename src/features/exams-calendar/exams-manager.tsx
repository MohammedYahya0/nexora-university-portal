"use client";

/**
 * مدير الاختبارات (`exams`) — المرحلة الرابعة (المرحلة الفرعية G).
 *
 * يعيد استخدام المدير العام المتصل بقاعدة البيانات (`AcademicManager`).
 * الجمهور الأكاديمي مُستنتَج من الطرح؛ إلغاء الاختبار إجراء صريح منفصل.
 * لوحة التعارضات **تحذيرية فقط**: تعرض تعارضات محتملة من بيانات مقروءة،
 * ولا تمنع الحفظ ولا تفرض قاعدة أكاديمية غير معتمدة.
 */

import type { Column } from "@/components/tables/data-table";
import { Alert } from "@/components/feedback/alert";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import {
  EXAM_STATUS_OPTIONS,
  EXAM_TYPE_OPTIONS,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import type { OfferingOption } from "@/features/schedules/schedules-manager";
import { formatClock, formatDate } from "@/lib/format";
import { examTypeLabel } from "@/lib/status-labels";
import type { AcademicExam, ExamConflict } from "@/types/academic";
import { ExamCancelButton } from "./exam-cancel-button";

const sortOptions: AcademicSort<AcademicExam>[] = [
  {
    value: "date",
    label: "التاريخ",
    compare: (a, b) =>
      a.examDate.localeCompare(b.examDate) ||
      (a.startTime ?? "").localeCompare(b.startTime ?? ""),
  },
  {
    value: "offering",
    label: "الطرح",
    compare: (a, b) => a.offeringLabel.localeCompare(b.offeringLabel, "ar"),
  },
  {
    value: "type",
    label: "النوع",
    compare: (a, b) => a.examType.localeCompare(b.examType),
  },
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
];

/** وقتان بصيغة HH:MM:SS إلى قيمة حقل الوقت HH:MM. */
function toClock(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

function timeRange(exam: AcademicExam): string {
  const start = exam.startTime ? formatClock(exam.startTime) : "—";
  const end = exam.endTime ? formatClock(exam.endTime) : "—";
  return `${start} – ${end}`;
}

function detailFields(row: AcademicExam): AcademicDetail[] {
  return [
    { label: "المقرر", value: `${row.courseName} (${row.courseCode})` },
    { label: "الطرح", value: row.offeringLabel },
    { label: "الجامعة", value: row.universityName },
    { label: "النوع", value: row.typeLabel },
    { label: "العنوان", value: row.title ?? "—" },
    { label: "التاريخ", value: <span className="dir-ltr">{row.examDate}</span> },
    { label: "الوقت", value: <span className="dir-ltr">{timeRange(row)}</span> },
    {
      label: "المدة",
      value: row.durationMinutes != null ? `${row.durationMinutes} دقيقة` : "غير محددة",
    },
    { label: "المكان", value: row.location ?? "غير محدد" },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "الملاحظات", value: row.notes ?? "—" },
    { label: "أُنشئ بواسطة", value: row.createdByName ?? "—" },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

/** تحذير تعارضي يُعرض أعلى الجدول — لا يمنع أي إجراء. */
function conflictNotice(conflicts: ExamConflict[], rows: AcademicExam[]) {
  if (conflicts.length === 0) return null;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const labelOf = (id: string) => {
    const row = byId.get(id);
    return row ? `${row.courseCode} — ${row.title ?? row.typeLabel} (${row.examDate})` : id;
  };

  return (
    <Alert tone="warning" title={`تعارضات محتملة (${conflicts.length}) — للتنبيه فقط`}>
      <p>
        التعارضات أدناه مستنتَجة من المواعيد والمكان ضمن البيانات المتاحة، وهي للتنبيه فقط ولا
        تمنع الحفظ ولا تُعدّ قاعدة أكاديمية معتمدة. راجعها يدوياً.
      </p>
      <ul className="mt-2 list-disc space-y-1 ps-5">
        {conflicts.map((conflict) => (
          <li key={`${conflict.firstId}:${conflict.secondId}`}>
            {labelOf(conflict.firstId)} ⇄ {labelOf(conflict.secondId)} — {conflict.reason}
          </li>
        ))}
      </ul>
    </Alert>
  );
}

export interface ExamsManagerProps {
  rows: AcademicExam[];
  offerings: OfferingOption[];
  conflicts: ExamConflict[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
  canCancel: boolean;
}

export function ExamsManager({
  rows,
  offerings,
  conflicts,
  canCreate,
  canUpdate,
  canArchive,
  canCancel,
}: ExamsManagerProps) {
  const offeringOptions = offerings.map((item) => ({ value: item.id, label: item.label }));

  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const offering = offerings.find((item) => item.id === (values.offeringId ?? ""));
    return [
      {
        key: "offeringId",
        label: "الطرح",
        type: "select",
        required: true,
        options: offeringOptions,
        hint: offering ? offering.label : "الجمهور الأكاديمي يُستنتَج من الطرح.",
      },
      {
        key: "examType",
        label: "نوع الاختبار",
        type: "select",
        required: true,
        options: EXAM_TYPE_OPTIONS,
      },
      { key: "title", label: "العنوان (اختياري)", hint: "حتى ٢٠٠ حرف." },
      { key: "examDate", label: "التاريخ", type: "date", required: true, ltr: true },
      {
        key: "startTime",
        label: "وقت البداية (اختياري)",
        type: "time",
        ltr: true,
        hint: "أدخل البداية والنهاية معاً أو اتركهما فارغين.",
      },
      { key: "endTime", label: "وقت النهاية (اختياري)", type: "time", ltr: true },
      {
        key: "durationMinutes",
        label: "المدة بالدقائق (اختياري)",
        type: "number",
        ltr: true,
      },
      { key: "location", label: "المكان (اختياري)", hint: "القاعة أو المكان، حتى ١٥٠ حرفاً." },
      { key: "notes", label: "ملاحظات (اختياري)", type: "textarea", fullWidth: true },
    ];
  };

  const filters: AcademicFilter<AcademicExam>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: Array.from(
        new Map(rows.map((row) => [row.universityId, row.universityName])).entries(),
      ).map(([value, label]) => ({ value, label })),
      match: (row, value) => row.universityId === value,
    },
    {
      key: "offering",
      label: "الطرح",
      options: offeringOptions,
      match: (row, value) => row.offeringId === value,
    },
    {
      key: "type",
      label: "النوع",
      options: EXAM_TYPE_OPTIONS,
      match: (row, value) => row.examType === value,
    },
  ];

  const columns: Column<AcademicExam>[] = [
    {
      key: "course",
      header: "المقرر / الطرح",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">
            {row.courseCode} — {row.courseName}
          </span>
          <span className="text-xs text-muted-foreground">{row.offeringLabel}</span>
        </div>
      ),
    },
    { key: "type", header: "النوع", cell: (row) => examTypeLabel(row.examType) },
    {
      key: "date",
      header: "التاريخ",
      cell: (row) => <span className="dir-ltr">{row.examDate}</span>,
    },
    {
      key: "time",
      header: "الوقت",
      cell: (row) => <span className="dir-ltr">{timeRange(row)}</span>,
      hiddenOnMobile: true,
    },
    { key: "location", header: "المكان", cell: (row) => row.location ?? "—", hiddenOnMobile: true },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <AcademicStatusBadge status={row.status} />,
    },
  ];

  return (
    <AcademicManager<AcademicExam>
      entity="exam"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["offeringId"]}
      caption="الاختبارات"
      entityName="اختبار"
      addLabel="إضافة اختبار"
      searchText={(row) =>
        [
          row.courseCode,
          row.courseName,
          row.offeringLabel,
          row.title ?? "",
          row.location ?? "",
          examTypeLabel(row.examType),
        ].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        offeringId: row.offeringId,
        examType: row.examType,
        title: row.title ?? "",
        examDate: row.examDate,
        startTime: toClock(row.startTime),
        endTime: toClock(row.endTime),
        durationMinutes: row.durationMinutes != null ? String(row.durationMinutes) : "",
        location: row.location ?? "",
        notes: row.notes ?? "",
      })}
      emptyValues={{
        offeringId: offerings[0]?.id ?? "",
        examType: "midterm",
        title: "",
        examDate: "",
        startTime: "",
        endTime: "",
        durationMinutes: "",
        location: "",
        notes: "",
      }}
      emptyTitle="لا توجد اختبارات"
      emptyDescription="أضف اختباراً مرتبطاً بطرح صحيح، وحدّد نوعه وتاريخه ووقته ومكانه اختيارياً."
      statusOptions={EXAM_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
      notice={conflictNotice(conflicts, rows)}
      rowActions={(row) =>
        canCancel && row.status !== "cancelled" && row.status !== "archived" ? (
          <ExamCancelButton id={row.id} title={row.title ?? examTypeLabel(row.examType)} />
        ) : null
      }
    />
  );
}
