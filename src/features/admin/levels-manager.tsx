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
import type { AcademicLevel } from "@/types/academic";

const sortOptions: AcademicSort<AcademicLevel>[] = [
  { value: "ordinal", label: "الترتيب", compare: (a, b) => a.ordinal - b.ordinal },
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
];

function detailFields(row: AcademicLevel): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "الترتيب", value: <span className="tabular-nums">{row.ordinal}</span> },
    { label: "التخصص", value: row.majorName },
    { label: "الكلية", value: row.collegeName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
  ];
}

export interface LevelsManagerProps {
  rows: AcademicLevel[];
  majors: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function LevelsManager({
  rows,
  majors,
  canCreate,
  canUpdate,
  canArchive,
}: LevelsManagerProps) {
  const majorOptions = majors.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    { key: "majorId", label: "التخصص", type: "select", required: true, options: majorOptions },
    { key: "ordinal", label: "الترتيب", type: "number", required: true, ltr: true, hint: "رقم موجب فريد داخل التخصص." },
    { key: "name", label: "اسم المستوى", required: true, fullWidth: true, placeholder: "مثال: المستوى الأول" },
    { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicLevel>[] = [
    {
      key: "major",
      label: "التخصص",
      options: majorOptions,
      match: (row, value) => row.majorId === value,
    },
  ];

  const columns: Column<AcademicLevel>[] = [
    {
      key: "name",
      header: "المستوى",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.name}</span>
          <span className="text-xs text-muted-foreground">{row.majorName}</span>
        </div>
      ),
    },
    {
      key: "ordinal",
      header: "الترتيب",
      align: "end",
      cell: (row) => <span className="tabular-nums">{row.ordinal}</span>,
    },
    { key: "college", header: "الكلية", cell: (row) => row.collegeName, hiddenOnMobile: true },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicLevel>
      entity="level"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["majorId"]}
      caption="المستويات الدراسية"
      entityName="مستوى"
      addLabel="إضافة مستوى"
      searchText={(row) => [row.name, row.majorName, row.collegeName, String(row.ordinal)].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({
        majorId: row.majorId,
        ordinal: String(row.ordinal),
        name: row.name,
        status: row.status,
      })}
      emptyValues={{
        majorId: majors[0]?.id ?? "",
        ordinal: String(rows.length + 1),
        name: "",
        status: "active",
      }}
      emptyTitle="لا توجد مستويات"
      emptyDescription="أضف مستويات دراسية داخل التخصص. العدد غير مثبّت برمجياً."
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
