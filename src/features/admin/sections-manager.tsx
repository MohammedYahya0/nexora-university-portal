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
  RECORD_STATUS_OPTIONS,
  type ParentOption,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate } from "@/lib/format";
import type { AcademicSection } from "@/types/academic";

const sortOptions: AcademicSort<AcademicSection>[] = [
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicSection): AcademicDetail[] {
  return [
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الدفعة", value: row.cohortName },
    { label: "المستوى", value: row.levelName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface SectionsManagerProps {
  rows: AcademicSection[];
  cohorts: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function SectionsManager({
  rows,
  cohorts,
  canCreate,
  canUpdate,
  canArchive,
}: SectionsManagerProps) {
  const cohortOptions = cohorts.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    { key: "cohortId", label: "الدفعة", type: "select", required: true, options: cohortOptions },
    { key: "code", label: "رمز الشعبة", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد داخل الدفعة." },
    { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicSection>[] = [
    {
      key: "cohort",
      label: "الدفعة",
      options: cohortOptions,
      match: (row, value) => row.cohortId === value,
    },
  ];

  const columns: Column<AcademicSection>[] = [
    {
      key: "code",
      header: "الشعبة",
      primary: true,
      cell: (row) => <span className="dir-ltr text-sm font-semibold text-foreground">{row.code}</span>,
    },
    { key: "cohort", header: "الدفعة", cell: (row) => row.cohortName },
    { key: "level", header: "المستوى", cell: (row) => row.levelName, hiddenOnMobile: true },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicSection>
      entity="section"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["cohortId"]}
      caption="الشعب"
      entityName="شعبة"
      addLabel="إضافة شعبة"
      searchText={(row) => [row.code, row.cohortName, row.levelName].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({ cohortId: row.cohortId, code: row.code, status: row.status })}
      emptyValues={{ cohortId: cohorts[0]?.id ?? "", code: "", status: "active" }}
      emptyTitle="لا توجد شعب"
      emptyDescription="الشعب اختيارية. أضف شعبة واربطها بدفعة عند اعتماد الهيكل."
      statusOptions={RECORD_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
    />
  );
}
