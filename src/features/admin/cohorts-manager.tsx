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
  COHORT_STATUS_OPTIONS,
  type ParentOption,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate } from "@/lib/format";
import type { AcademicCohort } from "@/types/academic";

const sortOptions: AcademicSort<AcademicCohort>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.name.localeCompare(b.name, "ar") },
  { value: "created", label: "الأحدث إنشاءً", compare: (a, b) => a.createdAt.localeCompare(b.createdAt) },
];

function detailFields(row: AcademicCohort): AcademicDetail[] {
  return [
    { label: "الاسم", value: row.name },
    { label: "المستوى", value: row.levelName },
    { label: "التخصص", value: row.majorName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface CohortsManagerProps {
  rows: AcademicCohort[];
  levels: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function CohortsManager({
  rows,
  levels,
  canCreate,
  canUpdate,
  canArchive,
}: CohortsManagerProps) {
  const levelOptions = levels.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    { key: "levelId", label: "المستوى", type: "select", required: true, options: levelOptions },
    { key: "name", label: "اسم الدفعة", required: true, fullWidth: true },
    { key: "status", label: "الحالة", type: "select", required: true, options: COHORT_STATUS_OPTIONS },
  ];

  const filters: AcademicFilter<AcademicCohort>[] = [
    {
      key: "level",
      label: "المستوى",
      options: levelOptions,
      match: (row, value) => row.levelId === value,
    },
  ];

  const columns: Column<AcademicCohort>[] = [
    {
      key: "name",
      header: "الدفعة",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.name}</span>
          <span className="text-xs text-muted-foreground">{row.levelName}</span>
        </div>
      ),
    },
    { key: "major", header: "التخصص", cell: (row) => row.majorName, hiddenOnMobile: true },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicCohort>
      entity="cohort"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["levelId"]}
      caption="دفعات المستويات"
      entityName="دفعة"
      addLabel="إضافة دفعة"
      searchText={(row) => [row.name, row.levelName, row.majorName].join(" ")}
      statusOf={(row) => row.status}
      toValues={(row) => ({ levelId: row.levelId, name: row.name, status: row.status })}
      emptyValues={{ levelId: levels[0]?.id ?? "", name: "", status: "active" }}
      emptyTitle="لا توجد دفعات"
      emptyDescription="أضف دفعة واربطها بمستوى. يمكن أن توجد عدة دفعات للمستوى مستقبلاً."
      statusOptions={COHORT_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
    />
  );
}
