"use client";

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { RECORD_STATUS_OPTIONS } from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate } from "@/lib/format";
import type { AcademicUniversity } from "@/types/academic";

const sortOptions: AcademicSort<AcademicUniversity>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicUniversity): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface UniversitiesManagerProps {
  rows: AcademicUniversity[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function UniversitiesManager({
  rows,
  canCreate,
  canUpdate,
  canArchive,
}: UniversitiesManagerProps) {
  const fields: CrudFieldSpec[] = [
    { key: "name", label: "اسم الجامعة", required: true, fullWidth: true },
    { key: "code", label: "رمز الجامعة", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد." },
    { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
  ];

  const columns: Column<AcademicUniversity>[] = [
    {
      key: "name",
      header: "الجامعة",
      primary: true,
      cell: (row) => <span className="text-sm font-semibold text-foreground">{row.name}</span>,
    },
    {
      key: "code",
      header: "الرمز",
      cell: (row) => <span className="dir-ltr text-xs text-muted-foreground">{row.code}</span>,
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <AcademicStatusBadge status={row.status} />,
    },
  ];

  return (
    <AcademicManager<AcademicUniversity>
      entity="university"
      rows={rows}
      columns={columns}
      fields={fields}
      caption="الجامعات"
      entityName="جامعة"
      addLabel="إضافة جامعة"
      searchText={(row) => [row.name, row.code].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({ name: row.name, code: row.code, status: row.status })}
      emptyValues={{ name: "", code: "", status: "active" }}
      emptyTitle="لا توجد جامعات"
      emptyDescription="أضف جامعة جديدة. تبقى بياناتها معزولة عن بقية الجامعات."
      statusOptions={RECORD_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      sortOptions={sortOptions}
      detailFields={detailFields}
    />
  );
}
