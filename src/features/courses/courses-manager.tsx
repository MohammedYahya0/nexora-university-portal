"use client";

import Link from "next/link";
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
import type { AcademicCourse } from "@/types/academic";

/** كلية مبسّطة مع جامعتها، لتصفية الخيارات حسب الجامعة المختارة. */
export interface CollegeOption extends ParentOption {
  universityId: string;
}

const sortOptions: AcademicSort<AcademicCourse>[] = [
  { value: "name", label: "الاسم", compare: (a, b) => a.nameAr.localeCompare(b.nameAr, "ar") },
  { value: "code", label: "الرمز", compare: (a, b) => a.code.localeCompare(b.code, "en") },
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
];

function formatCreditHours(value: number | null): string {
  if (value === null) return "—";
  return String(value);
}

function detailFields(row: AcademicCourse): AcademicDetail[] {
  return [
    { label: "الاسم بالعربية", value: row.nameAr },
    { label: "الاسم بالإنجليزية", value: row.nameEn ?? "—" },
    { label: "الرمز", value: <span className="dir-ltr">{row.code}</span> },
    { label: "الجامعة", value: row.universityName },
    { label: "الكلية", value: row.collegeName ?? "على مستوى الجامعة" },
    { label: "الساعات المعتمدة", value: formatCreditHours(row.creditHours) },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface CoursesManagerProps {
  rows: AcademicCourse[];
  universities: ParentOption[];
  colleges: CollegeOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function CoursesManager({
  rows,
  universities,
  colleges,
  canCreate,
  canUpdate,
  canArchive,
}: CoursesManagerProps) {
  const universityOptions = universities.map((item) => ({ value: item.id, label: item.name }));

  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const universityId = values.universityId ?? "";
    const collegeOptions = colleges
      .filter((item) => item.universityId === universityId)
      .map((item) => ({ value: item.id, label: item.name }));

    return [
      {
        key: "universityId",
        label: "الجامعة",
        type: "select",
        required: true,
        options: universityOptions,
      },
      {
        key: "collegeId",
        label: "الكلية (اختياري)",
        type: "select",
        options: collegeOptions,
        placeholder: "على مستوى الجامعة",
        hint:
          collegeOptions.length > 0
            ? "يجب أن تتبع الكلية الجامعة نفسها."
            : "لا توجد كليات في هذه الجامعة بعد.",
      },
      { key: "code", label: "رمز المقرر", required: true, ltr: true, hint: "حتى ٢٠ حرفاً، فريد داخل الجامعة." },
      { key: "nameAr", label: "الاسم بالعربية", required: true, fullWidth: true },
      { key: "nameEn", label: "الاسم بالإنجليزية (اختياري)", ltr: true },
      {
        key: "creditHours",
        label: "الساعات المعتمدة (اختياري)",
        type: "number",
        ltr: true,
        hint: "رقم بين ٠ و٣٠، ويمكن أن يكون كسرياً (مثل 2.5).",
      },
      { key: "status", label: "الحالة", type: "select", required: true, options: RECORD_STATUS_OPTIONS },
      {
        key: "description",
        label: "الوصف (اختياري)",
        type: "textarea",
        fullWidth: true,
        hint: "حتى ٢٠٠٠ حرف.",
      },
    ];
  };

  const filters: AcademicFilter<AcademicCourse>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: universityOptions,
      match: (row, value) => row.universityId === value,
    },
    {
      key: "college",
      label: "الكلية",
      options: colleges.map((item) => ({ value: item.id, label: item.name })),
      match: (row, value) => row.collegeId === value,
    },
  ];

  const columns: Column<AcademicCourse>[] = [
    {
      key: "name",
      header: "المقرر",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.nameAr}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.code}</span>
        </div>
      ),
    },
    { key: "university", header: "الجامعة", cell: (row) => row.universityName, hiddenOnMobile: true },
    {
      key: "college",
      header: "الكلية",
      cell: (row) => row.collegeName ?? "—",
      hiddenOnMobile: true,
    },
    {
      key: "creditHours",
      header: "الساعات",
      cell: (row) => <span className="dir-ltr">{formatCreditHours(row.creditHours)}</span>,
      hiddenOnMobile: true,
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
    {
      key: "links",
      header: "الربط الأكاديمي",
      align: "end",
      cell: (row) => (
        <Link
          href={`/admin/courses/${row.id}`}
          className="rounded text-xs font-medium text-accent transition-colors hover:underline"
        >
          التخصصات والمستويات
        </Link>
      ),
    },
  ];

  return (
    <AcademicManager<AcademicCourse>
      entity="course"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["universityId"]}
      caption="المقررات"
      entityName="مقرر"
      addLabel="إضافة مقرر"
      searchText={(row) =>
        [row.nameAr, row.nameEn ?? "", row.code, row.universityName, row.collegeName ?? ""].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        universityId: row.universityId,
        collegeId: row.collegeId ?? "",
        code: row.code,
        nameAr: row.nameAr,
        nameEn: row.nameEn ?? "",
        creditHours: row.creditHours === null ? "" : String(row.creditHours),
        description: row.description ?? "",
        status: row.status,
      })}
      emptyValues={{
        universityId: universities[0]?.id ?? "",
        collegeId: "",
        code: "",
        nameAr: "",
        nameEn: "",
        creditHours: "",
        description: "",
        status: "active",
      }}
      emptyTitle="لا توجد مقررات"
      emptyDescription="أضف مقرراً واربطه بجامعة، مع كلية اختيارية، ثم اربطه بالتخصصات من صفحة الربط الأكاديمي."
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
