"use client";

/**
 * مدير الجداول الأسبوعية (`schedules`) — المرحلة الرابعة (المرحلة الفرعية D).
 *
 * يعيد استخدام المدير العام المتصل بقاعدة البيانات (`AcademicManager`) بنفس
 * نمط مديري المقررات والطرح. الإخفاء/الإظهار حسب الصلاحية تجربة استخدام فقط،
 * والتفويض النهائي في إجراءات الخادم وفي RLS.
 */

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import {
  DAY_OF_WEEK_OPTIONS,
  SCHEDULE_STATUS_OPTIONS,
  SESSION_TYPE_OPTIONS,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { dayName, formatClock, formatDate } from "@/lib/format";
import { sessionTypeLabel } from "@/lib/status-labels";
import type { AcademicSchedule } from "@/types/academic";

/** خيار طرح مبسّط (للعرض وفي قوائم الاختيار والتصفية). */
export interface OfferingOption {
  id: string;
  label: string;
  universityId: string;
}

const sortOptions: AcademicSort<AcademicSchedule>[] = [
  {
    value: "day",
    label: "اليوم",
    compare: (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime),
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

function timeRange(start: string, end: string): string {
  return `${formatClock(start)} – ${formatClock(end)}`;
}

function detailFields(row: AcademicSchedule): AcademicDetail[] {
  return [
    { label: "الطرح", value: row.offeringLabel },
    { label: "الجامعة", value: row.universityName },
    { label: "اليوم", value: dayName(row.dayOfWeek) },
    { label: "الوقت", value: <span className="dir-ltr">{timeRange(row.startTime, row.endTime)}</span> },
    { label: "القاعة", value: row.room ?? "غير محددة" },
    { label: "نوع الحصة", value: sessionTypeLabel(row.sessionType) },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface SchedulesManagerProps {
  rows: AcademicSchedule[];
  offerings: OfferingOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function SchedulesManager({
  rows,
  offerings,
  canCreate,
  canUpdate,
  canArchive,
}: SchedulesManagerProps) {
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
        hint: offering ? offering.label : "اختر الطرح الذي تنتمي إليه الحصة.",
      },
      {
        key: "dayOfWeek",
        label: "اليوم",
        type: "select",
        required: true,
        options: DAY_OF_WEEK_OPTIONS,
      },
      { key: "startTime", label: "وقت البداية", type: "time", required: true, ltr: true },
      { key: "endTime", label: "وقت النهاية", type: "time", required: true, ltr: true },
      { key: "room", label: "القاعة (اختياري)", hint: "حتى ١٠٠ حرف." },
      {
        key: "sessionType",
        label: "نوع الحصة",
        type: "select",
        required: true,
        options: SESSION_TYPE_OPTIONS,
      },
      {
        key: "status",
        label: "الحالة",
        type: "select",
        required: true,
        options: SCHEDULE_STATUS_OPTIONS,
      },
    ];
  };

  const filters: AcademicFilter<AcademicSchedule>[] = [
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
      key: "sessionType",
      label: "نوع الحصة",
      options: SESSION_TYPE_OPTIONS,
      match: (row, value) => row.sessionType === value,
    },
  ];

  const columns: Column<AcademicSchedule>[] = [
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
    { key: "day", header: "اليوم", cell: (row) => dayName(row.dayOfWeek) },
    {
      key: "time",
      header: "الوقت",
      cell: (row) => (
        <span className="dir-ltr">{timeRange(row.startTime, row.endTime)}</span>
      ),
    },
    { key: "room", header: "القاعة", cell: (row) => row.room ?? "—", hiddenOnMobile: true },
    {
      key: "sessionType",
      header: "النوع",
      cell: (row) => sessionTypeLabel(row.sessionType),
      hiddenOnMobile: true,
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicSchedule>
      entity="schedule"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["offeringId"]}
      caption="الجداول الأسبوعية"
      entityName="حصة"
      addLabel="إضافة حصة"
      searchText={(row) =>
        [
          row.offeringLabel,
          row.universityName,
          dayName(row.dayOfWeek),
          row.room ?? "",
          sessionTypeLabel(row.sessionType),
        ].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        offeringId: row.offeringId,
        dayOfWeek: String(row.dayOfWeek),
        startTime: toClock(row.startTime),
        endTime: toClock(row.endTime),
        room: row.room ?? "",
        sessionType: row.sessionType,
        status: row.status,
      })}
      emptyValues={{
        offeringId: offerings[0]?.id ?? "",
        dayOfWeek: "0",
        startTime: "08:00",
        endTime: "09:00",
        room: "",
        sessionType: "lecture",
        status: "scheduled",
      }}
      emptyTitle="لا توجد حصص"
      emptyDescription="أضف حصة أسبوعية لطرح: اختر الطرح واليوم والوقت والقاعة، مع نوع الحصة. تمنع القاعدة تعارض القاعة أو مجموعة الحضور."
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
