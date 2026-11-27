"use client";

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import {
  PERIOD_STATUS_OPTIONS,
  type ParentOption,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate, formatShortDate } from "@/lib/format";
import type { AcademicYear } from "@/types/academic";

const sortOptions: AcademicSort<AcademicYear>[] = [
  { value: "label", label: "التسمية", compare: (a, b) => a.label.localeCompare(b.label, "ar") },
  { value: "start", label: "تاريخ البداية", compare: (a, b) => a.startDate.localeCompare(b.startDate) },
];

function detailFields(row: AcademicYear): AcademicDetail[] {
  return [
    { label: "التسمية", value: row.label },
    { label: "الجامعة", value: row.universityName },
    {
      label: "من",
      value: <span className="dir-ltr">{formatShortDate(row.startDate)}</span>,
    },
    {
      label: "إلى",
      value: <span className="dir-ltr">{formatShortDate(row.endDate)}</span>,
    },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
  ];
}

export interface AcademicYearsManagerProps {
  rows: AcademicYear[];
  universities: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function AcademicYearsManager({
  rows,
  universities,
  canCreate,
  canUpdate,
  canArchive,
}: AcademicYearsManagerProps) {
  const universityOptions = universities.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    { key: "universityId", label: "الجامعة", type: "select", required: true, options: universityOptions },
    { key: "label", label: "تسمية السنة", required: true, placeholder: "مثال: 2026/2027" },
    { key: "startDate", label: "تاريخ البداية", type: "date", required: true, ltr: true },
    { key: "endDate", label: "تاريخ النهاية", type: "date", required: true, ltr: true },
    { key: "status", label: "الحالة", type: "select", required: true, options: PERIOD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicYear>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: universityOptions,
      match: (row, value) => row.universityId === value,
    },
  ];

  const columns: Column<AcademicYear>[] = [
    {
      key: "label",
      header: "السنة الأكاديمية",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="dir-ltr text-sm font-semibold text-foreground">{row.label}</span>
          <span className="text-xs text-muted-foreground">{row.universityName}</span>
        </div>
      ),
    },
    {
      key: "range",
      header: "المدة",
      cell: (row) => (
        <span className="dir-ltr text-xs text-muted-foreground">
          {formatShortDate(row.startDate)} – {formatShortDate(row.endDate)}
        </span>
      ),
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicYear>
      entity="academic_year"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["universityId"]}
      caption="السنوات الأكاديمية"
      entityName="سنة أكاديمية"
      addLabel="إضافة سنة"
      searchText={(row) => [row.label, row.universityName].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({
        universityId: row.universityId,
        label: row.label,
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
      })}
      emptyValues={{
        universityId: universities[0]?.id ?? "",
        label: "",
        startDate: "",
        endDate: "",
        status: "planned",
      }}
      emptyTitle="لا توجد سنوات أكاديمية"
      emptyDescription="أضف سنة أكاديمية بتواريخها الفعلية. لا تُخترع تواريخ افتراضية."
      statusOptions={PERIOD_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
    />
  );
}
