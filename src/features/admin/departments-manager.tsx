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
import type { AcademicDepartment } from "@/types/academic";

const sortOptions: AcademicSort<AcademicDepartment>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicDepartment): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الكلية", value: row.collegeName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface DepartmentsManagerProps {
  rows: AcademicDepartment[];
  colleges: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function DepartmentsManager({
  rows,
  colleges,
  canCreate,
  canUpdate,
  canArchive,
}: DepartmentsManagerProps) {
  const collegeOptions = colleges.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    {
      key: "collegeId",
      label: "الكلية",
      type: "select",
      required: true,
      options: collegeOptions,
    },
    { key: "name", label: "اسم القسم", required: true, fullWidth: true },
    { key: "code", label: "رمز القسم", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد داخل الكلية." },
    { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicDepartment>[] = [
    {
      key: "college",
      label: "الكلية",
      options: collegeOptions,
      match: (row, value) => row.collegeId === value,
    },
  ];

  const columns: Column<AcademicDepartment>[] = [
    {
      key: "name",
      header: "القسم",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.name}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.code}</span>
        </div>
      ),
    },
    { key: "college", header: "الكلية", cell: (row) => row.collegeName, hiddenOnMobile: true },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicDepartment>
      entity="department"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["collegeId"]}
      caption="الأقسام"
      entityName="قسم"
      addLabel="إضافة قسم"
      searchText={(row) => [row.name, row.code, row.collegeName].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({
        collegeId: row.collegeId,
        name: row.name,
        code: row.code,
        status: row.status,
      })}
      emptyValues={{
        collegeId: colleges[0]?.id ?? "",
        name: "",
        code: "",
        status: "active",
      }}
      emptyTitle="لا توجد أقسام"
      emptyDescription="الأقسام اختيارية. أضف قسماً واربطه بكلية عند اعتماد الهيكل."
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
