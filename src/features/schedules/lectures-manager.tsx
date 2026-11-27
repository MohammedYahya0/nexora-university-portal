"use client";

/**
 * مدير المحاضرات المؤرّخة (`lectures`) — المرحلة الرابعة (المرحلة الفرعية D).
 *
 * يعيد استخدام المدير العام (`AcademicManager`). عند اختيار حصة (`scheduleId`)
 * تُصفّى القائمة لتُظهر حصص الطرح المختار فقط؛ ويتحقق الخادم والقاعدة من أن
 * الحصة تتبع الطرح نفسه. الإخفاء/الإظهار حسب الصلاحية تجربة استخدام فقط.
 */

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { SCHEDULE_STATUS_OPTIONS } from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatClock, formatDate } from "@/lib/format";
import type { AcademicLecture } from "@/types/academic";
import type { OfferingOption } from "@/features/schedules/schedules-manager";

/** خيار حصة مبسّط، مربوط بمعرّف الطرح لتصفية القائمة حسب الطرح المختار. */
export interface ScheduleOption {
  id: string;
  label: string;
  offeringId: string;
}

const sortOptions: AcademicSort<AcademicLecture>[] = [
  {
    value: "date",
    label: "التاريخ",
    compare: (a, b) => a.lectureDate.localeCompare(b.lectureDate),
  },
  {
    value: "offering",
    label: "الطرح",
    compare: (a, b) => a.offeringLabel.localeCompare(b.offeringLabel, "ar"),
  },
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
];

/** يحوّل وقت القاعدة "HH:MM:SS" إلى قيمة حقل الوقت "HH:MM". */
function toClock(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

function lectureTime(row: AcademicLecture): string {
  if (!row.startTime || !row.endTime) return "غير محدّد";
  return `${formatClock(row.startTime)} – ${formatClock(row.endTime)}`;
}

function detailFields(row: AcademicLecture): AcademicDetail[] {
  return [
    { label: "الطرح", value: row.offeringLabel },
    { label: "الجامعة", value: row.universityName },
    { label: "التاريخ", value: formatDate(row.lectureDate) },
    { label: "الوقت", value: <span className="dir-ltr">{lectureTime(row)}</span> },
    { label: "القاعة", value: row.room ?? "غير محددة" },
    { label: "الموضوع", value: row.topic ?? "—" },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "ملاحظات", value: row.notes ?? "—" },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface LecturesManagerProps {
  rows: AcademicLecture[];
  offerings: OfferingOption[];
  schedules: ScheduleOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function LecturesManager({
  rows,
  offerings,
  schedules,
  canCreate,
  canUpdate,
  canArchive,
}: LecturesManagerProps) {
  const offeringOptions = offerings.map((item) => ({ value: item.id, label: item.label }));

  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const offeringId = values.offeringId ?? "";
    const scheduleOptions = schedules
      .filter((item) => item.offeringId === offeringId)
      .map((item) => ({ value: item.id, label: item.label }));

    return [
      {
        key: "offeringId",
        label: "الطرح",
        type: "select",
        required: true,
        options: offeringOptions,
      },
      {
        key: "scheduleId",
        label: "الحصة المرتبطة (اختياري)",
        type: "select",
        options: scheduleOptions,
        placeholder: "بدون حصة",
        hint:
          scheduleOptions.length === 0
            ? "لا توجد حصص لهذا الطرح؛ يمكن إضافة محاضرة مستقلة."
            : "تُعرض حصص الطرح المختار فقط.",
      },
      { key: "lectureDate", label: "تاريخ المحاضرة", type: "date", required: true, ltr: true },
      { key: "startTime", label: "وقت البداية (اختياري)", type: "time", ltr: true },
      { key: "endTime", label: "وقت النهاية (اختياري)", type: "time", ltr: true },
      { key: "room", label: "القاعة (اختياري)", hint: "حتى ١٠٠ حرف." },
      { key: "topic", label: "الموضوع (اختياري)", fullWidth: true, hint: "حتى ٢٠٠ حرف." },
      {
        key: "status",
        label: "الحالة",
        type: "select",
        required: true,
        options: SCHEDULE_STATUS_OPTIONS,
      },
      {
        key: "notes",
        label: "ملاحظات (اختياري)",
        type: "textarea",
        fullWidth: true,
        hint: "حتى ٢٠٠٠ حرف.",
      },
    ];
  };

  const filters: AcademicFilter<AcademicLecture>[] = [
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
  ];

  const columns: Column<AcademicLecture>[] = [
    {
      key: "offering",
      header: "الطرح",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.offeringLabel}</span>
          <span className="text-xs text-muted-foreground">{row.universityName}</span>
        </div>
      ),
    },
    { key: "date", header: "التاريخ", cell: (row) => formatDate(row.lectureDate) },
    {
      key: "time",
      header: "الوقت",
      cell: (row) => <span className="dir-ltr">{lectureTime(row)}</span>,
      hiddenOnMobile: true,
    },
    { key: "topic", header: "الموضوع", cell: (row) => row.topic ?? "—", hiddenOnMobile: true },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicLecture>
      entity="lecture"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["offeringId"]}
      caption="المحاضرات المؤرّخة"
      entityName="محاضرة"
      addLabel="إضافة محاضرة"
      searchText={(row) =>
        [
          row.offeringLabel,
          row.universityName,
          row.topic ?? "",
          row.room ?? "",
          row.notes ?? "",
        ].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        offeringId: row.offeringId,
        scheduleId: row.scheduleId ?? "",
        lectureDate: row.lectureDate,
        startTime: toClock(row.startTime),
        endTime: toClock(row.endTime),
        room: row.room ?? "",
        topic: row.topic ?? "",
        status: row.status,
        notes: row.notes ?? "",
      })}
      emptyValues={{
        offeringId: offerings[0]?.id ?? "",
        scheduleId: "",
        lectureDate: "",
        startTime: "",
        endTime: "",
        room: "",
        topic: "",
        status: "scheduled",
        notes: "",
      }}
      emptyTitle="لا توجد محاضرات"
      emptyDescription="أضف محاضرة مؤرّخة لطرح: اختر الطرح والتاريخ، ويمكن ربطها بحصة أسبوعية من الطرح نفسه."
      statusOptions={SCHEDULE_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
    />
  );
}
