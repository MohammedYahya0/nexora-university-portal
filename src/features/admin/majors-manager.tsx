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
import type { AcademicMajor } from "@/types/academic";

/** قسم مبسّط مع كليته، لتصفية الخيارات حسب الكلية المختارة. */
export interface DepartmentOption extends ParentOption {
  collegeId: string;
}

const sortOptions: AcademicSort<AcademicMajor>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicMajor): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الكلية", value: row.collegeName },
    { label: "القسم", value: row.departmentName ?? "بدون قسم" },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface MajorsManagerProps {
  rows: AcademicMajor[];
  colleges: ParentOption[];
  departments: DepartmentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function MajorsManager({
  rows,
  colleges,
  departments,
  canCreate,
  canUpdate,
  canArchive,
}: MajorsManagerProps) {
  const collegeOptions = colleges.map((item) => ({ value: item.id, label: item.name }));

  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const collegeId = values.collegeId ?? "";
    const departmentOptions = departments
      .filter((item) => item.collegeId === collegeId)
      .map((item) => ({ value: item.id, label: item.name }));

    return [
      {
        key: "collegeId",
        label: "الكلية",
        type: "select",
        required: true,
        options: collegeOptions,
      },
      {
        key: "departmentId",
        label: "القسم (اختياري)",
        type: "select",
        options: departmentOptions,
        placeholder: "بدون قسم",
        hint:
          departmentOptions.length > 0
            ? "يجب أن يتبع القسم الكلية نفسها."
            : "لا توجد أقسام في هذه الكلية بعد.",
      },
      { key: "name", label: "اسم التخصص", required: true, fullWidth: true },
      { key: "code", label: "رمز التخصص", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد داخل الكلية." },
      { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
    ];
  };

  const filters: AcademicFilter<AcademicMajor>[] = [
    {
      key: "college",
      label: "الكلية",
      options: collegeOptions,
      match: (row, value) => row.collegeId === value,
    },
    {
      key: "department",
      label: "القسم",
      options: departments.map((item) => ({ value: item.id, label: item.name })),
      match: (row, value) => row.departmentId === value,
    },
  ];

  const columns: Column<AcademicMajor>[] = [
    {
      key: "name",
      header: "التخصص",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.name}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.code}</span>
        </div>
      ),
    },
    { key: "college", header: "الكلية", cell: (row) => row.collegeName, hiddenOnMobile: true },
    {
      key: "department",
      header: "القسم",
      cell: (row) => row.departmentName ?? "—",
      hiddenOnMobile: true,
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicMajor>
      entity="major"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["collegeId"]}
      caption="التخصصات"
      entityName="تخصص"
      addLabel="إضافة تخصص"
      searchText={(row) =>
        [row.name, row.code, row.collegeName, row.departmentName ?? ""].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        collegeId: row.collegeId,
        departmentId: row.departmentId ?? "",
        name: row.name,
        code: row.code,
        status: row.status,
      })}
      emptyValues={{
        collegeId: colleges[0]?.id ?? "",
        departmentId: "",
        name: "",
        code: "",
        status: "active",
      }}
      emptyTitle="لا توجد تخصصات"
      emptyDescription="أضف تخصصاً واربطه بكلية، مع قسم اختياري."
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
