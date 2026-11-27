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
import type { AcademicCollege } from "@/types/academic";

const sortOptions: AcademicSort<AcademicCollege>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicCollege): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الجامعة", value: row.universityName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface CollegesManagerProps {
  rows: AcademicCollege[];
  universities: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function CollegesManager({
  rows,
  universities,
  canCreate,
  canUpdate,
  canArchive,
}: CollegesManagerProps) {
  const universityOptions = universities.map((item) => ({
    value: item.id,
    label: item.name,
  }));

  const fields: CrudFieldSpec[] = [
    {
      key: "universityId",
      label: "الجامعة",
      type: "select",
      required: true,
      options: universityOptions,
    },
    { key: "name", label: "اسم الكلية", required: true, fullWidth: true },
    { key: "code", label: "رمز الكلية", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد داخل الجامعة." },
    { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicCollege>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: universityOptions,
      match: (row, value) => row.universityId === value,
    },
  ];

  const columns: Column<AcademicCollege>[] = [
    {
      key: "name",
      header: "الكلية",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.name}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.code}</span>
        </div>
      ),
    },
    {
      key: "university",
      header: "الجامعة",
      cell: (row) => row.universityName,
      hiddenOnMobile: true,
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <AcademicStatusBadge status={row.status} />,
    },
  ];

  return (
    <AcademicManager<AcademicCollege>
      entity="college"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["universityId"]}
      caption="الكليات"
      entityName="كلية"
      addLabel="إضافة كلية"
      searchText={(row) => [row.name, row.code, row.universityName].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({
        universityId: row.universityId,
        name: row.name,
        code: row.code,
        status: row.status,
      })}
      emptyValues={{
        universityId: universities[0]?.id ?? "",
        name: "",
        code: "",
        status: "active",
      }}
      emptyTitle="لا توجد كليات"
      emptyDescription="أضف كلية جديدة واربطها بجامعة."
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
