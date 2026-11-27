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
import type { AcademicSemester } from "@/types/academic";

const sortOptions: AcademicSort<AcademicSemester>[] = [
  { value: "start", label: "تاريخ البداية", compare: (a, b) => a.startDate.localeCompare(b.startDate) },
  { value: "label", label: "التسمية", compare: (a, b) => a.label.localeCompare(b.label, "ar") },
];

function detailFields(row: AcademicSemester): AcademicDetail[] {
  return [
    { label: "التسمية", value: row.label },
    { label: "السنة الأكاديمية", value: row.academicYearLabel },
    { label: "من", value: <span className="dir-ltr">{formatShortDate(row.startDate)}</span> },
    { label: "إلى", value: <span className="dir-ltr">{formatShortDate(row.endDate)}</span> },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
  ];
}

export interface SemestersManagerProps {
  rows: AcademicSemester[];
  academicYears: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function SemestersManager({
  rows,
  academicYears,
  canCreate,
  canUpdate,
  canArchive,
}: SemestersManagerProps) {
  const yearOptions = academicYears.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    { key: "academicYearId", label: "السنة الأكاديمية", type: "select", required: true, options: yearOptions },
    { key: "label", label: "تسمية الفصل", required: true, placeholder: "مثال: الفصل الأول" },
    { key: "startDate", label: "تاريخ البداية", type: "date", required: true, ltr: true },
    { key: "endDate", label: "تاريخ النهاية", type: "date", required: true, ltr: true },
    { key: "status", label: "الحالة", type: "select", required: true, options: PERIOD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicSemester>[] = [
    {
      key: "year",
      label: "السنة الأكاديمية",
      options: yearOptions,
      match: (row, value) => row.academicYearId === value,
    },
  ];

  const columns: Column<AcademicSemester>[] = [
    {
      key: "label",
      header: "الفصل الدراسي",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.label}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.academicYearLabel}</span>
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
    <AcademicManager<AcademicSemester>
      entity="semester"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["academicYearId"]}
      caption="الفصول الدراسية"
      entityName="فصل دراسي"
      addLabel="إضافة فصل"
      searchText={(row) => [row.label, row.academicYearLabel].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({
        academicYearId: row.academicYearId,
        label: row.label,
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
      })}
      emptyValues={{
        academicYearId: academicYears[0]?.id ?? "",
        label: "",
        startDate: "",
        endDate: "",
        status: "planned",
      }}
      emptyTitle="لا توجد فصول دراسية"
      emptyDescription="أضف فصلاً واربطه بسنة أكاديمية بتواريخ فعلية."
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
