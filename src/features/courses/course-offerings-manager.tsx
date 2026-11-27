"use client";

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { RECORD_STATUS_OPTIONS } from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate } from "@/lib/format";
import type { AcademicCourseOffering } from "@/types/academic";

/** خيار مقرر مع جامعته، لتصفية التخصصات والسنوات حسب جامعة المقرر. */
export interface CourseOption {
  id: string;
  label: string;
  universityId: string;
}
export interface OfferingCollegeOption {
  id: string;
  name: string;
  universityId: string;
}
export interface OfferingMajorOption {
  id: string;
  name: string;
  collegeId: string;
}
export interface OfferingLevelOption {
  id: string;
  name: string;
  majorId: string;
}
export interface OfferingCohortOption {
  id: string;
  name: string;
  levelId: string;
}
export interface OfferingSectionOption {
  id: string;
  code: string;
  cohortId: string;
}
export interface OfferingYearOption {
  id: string;
  label: string;
  universityId: string;
}
export interface OfferingSemesterOption {
  id: string;
  label: string;
  academicYearId: string;
}

const sortOptions: AcademicSort<AcademicCourseOffering>[] = [
  {
    value: "course",
    label: "المقرر",
    compare: (a, b) => a.courseName.localeCompare(b.courseName, "ar"),
  },
  {
    value: "major",
    label: "التخصص",
    compare: (a, b) => a.majorName.localeCompare(b.majorName, "ar"),
  },
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
];

function placement(row: AcademicCourseOffering): string {
  const parts = [row.majorName, row.levelName];
  if (row.cohortName) parts.push(row.cohortName);
  if (row.sectionCode) parts.push(`شعبة ${row.sectionCode}`);
  return parts.join(" — ");
}

function detailFields(row: AcademicCourseOffering): AcademicDetail[] {
  return [
    {
      label: "المقرر",
      value: (
        <span className="flex flex-col">
          <span>{row.courseName}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.courseCode}</span>
        </span>
      ),
    },
    { label: "الجامعة", value: row.universityName },
    { label: "الكلية", value: row.collegeName },
    { label: "التخصص", value: row.majorName },
    { label: "المستوى", value: row.levelName },
    { label: "الدفعة", value: row.cohortName ?? "غير محددة (كل دفعات المستوى)" },
    { label: "الشعبة", value: row.sectionCode ?? "غير محددة" },
    { label: "السنة الأكاديمية", value: row.academicYearLabel },
    { label: "الفصل الدراسي", value: row.semesterLabel },
    { label: "أستاذ المقرر", value: row.instructorName ?? "—" },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface CourseOfferingsManagerProps {
  rows: AcademicCourseOffering[];
  courses: CourseOption[];
  colleges: OfferingCollegeOption[];
  majors: OfferingMajorOption[];
  levels: OfferingLevelOption[];
  cohorts: OfferingCohortOption[];
  sections: OfferingSectionOption[];
  years: OfferingYearOption[];
  semesters: OfferingSemesterOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
}

export function CourseOfferingsManager({
  rows,
  courses,
  colleges,
  majors,
  levels,
  cohorts,
  sections,
  years,
  semesters,
  canCreate,
  canUpdate,
  canArchive,
}: CourseOfferingsManagerProps) {
  const courseOptions = courses.map((item) => ({ value: item.id, label: item.label }));

  const firstCourse = courses[0];
  const firstUniversityId = firstCourse?.universityId ?? "";
  const firstYear = years.find((item) => item.universityId === firstUniversityId);
  const firstSemester = firstYear
    ? semesters.find((item) => item.academicYearId === firstYear.id)
    : undefined;

  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const course = courses.find((item) => item.id === (values.courseId ?? ""));
    const universityId = course?.universityId ?? "";

    const majorOptions = majors
      .filter((major) => {
        const college = colleges.find((item) => item.id === major.collegeId);
        return college?.universityId === universityId;
      })
      .map((item) => ({ value: item.id, label: item.name }));

    const majorId = values.majorId ?? "";
    const levelOptions = levels
      .filter((item) => item.majorId === majorId)
      .map((item) => ({ value: item.id, label: item.name }));

    const levelId = values.levelId ?? "";
    const cohortOptions = cohorts
      .filter((item) => item.levelId === levelId)
      .map((item) => ({ value: item.id, label: item.name }));

    const cohortId = values.cohortId ?? "";
    const sectionOptions = sections
      .filter((item) => item.cohortId === cohortId)
      .map((item) => ({ value: item.id, label: item.code }));

    const yearOptions = years
      .filter((item) => item.universityId === universityId)
      .map((item) => ({ value: item.id, label: item.label }));

    const yearId = values.academicYearId ?? "";
    const semesterOptions = semesters
      .filter((item) => item.academicYearId === yearId)
      .map((item) => ({ value: item.id, label: item.label }));

    return [
      {
        key: "courseId",
        label: "المقرر",
        type: "select",
        required: true,
        options: courseOptions,
      },
      {
        key: "academicYearId",
        label: "السنة الأكاديمية",
        type: "select",
        required: true,
        options: yearOptions,
        hint: yearOptions.length === 0 ? "لا توجد سنوات أكاديمية في جامعة المقرر." : undefined,
      },
      {
        key: "semesterId",
        label: "الفصل الدراسي",
        type: "select",
        required: true,
        options: semesterOptions,
        hint: semesterOptions.length === 0 ? "اختر سنة أكاديمية أولاً." : undefined,
      },
      {
        key: "majorId",
        label: "التخصص",
        type: "select",
        required: true,
        options: majorOptions,
      },
      {
        key: "levelId",
        label: "المستوى",
        type: "select",
        required: true,
        options: levelOptions,
        hint: levelOptions.length === 0 ? "اختر التخصص أولاً." : undefined,
      },
      {
        key: "cohortId",
        label: "الدفعة (اختياري)",
        type: "select",
        options: cohortOptions,
        placeholder: "كل دفعات المستوى",
        hint: "اتركها فارغة لطرح المقرر لكل دفعات المستوى.",
      },
      {
        key: "sectionId",
        label: "الشعبة (اختياري)",
        type: "select",
        options: sectionOptions,
        placeholder: "بدون شعبة",
        hint:
          cohortOptions.length === 0
            ? "اختر دفعة أولاً لإتاحة الشعب."
            : "يجب أن تتبع الشعبة الدفعة المختارة.",
      },
      {
        key: "instructorName",
        label: "أستاذ المقرر (اختياري)",
        fullWidth: true,
        hint: "٢–١٥٠ حرفاً.",
      },
      {
        key: "status",
        label: "الحالة",
        type: "select",
        required: true,
        options: RECORD_STATUS_OPTIONS,
      },
    ];
  };

  const filters: AcademicFilter<AcademicCourseOffering>[] = [
    {
      key: "course",
      label: "المقرر",
      options: courseOptions,
      match: (row, value) => row.courseId === value,
    },
    {
      key: "major",
      label: "التخصص",
      options: majors.map((item) => ({ value: item.id, label: item.name })),
      match: (row, value) => row.majorId === value,
    },
    {
      key: "year",
      label: "السنة",
      options: years.map((item) => ({ value: item.id, label: item.label })),
      match: (row, value) => row.academicYearId === value,
    },
    {
      key: "semester",
      label: "الفصل",
      options: semesters.map((item) => ({ value: item.id, label: item.label })),
      match: (row, value) => row.semesterId === value,
    },
  ];

  const columns: Column<AcademicCourseOffering>[] = [
    {
      key: "course",
      header: "المقرر",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.courseName}</span>
          <span className="dir-ltr text-xs text-muted-foreground">{row.courseCode}</span>
        </div>
      ),
    },
    { key: "placement", header: "التخصص/المستوى", cell: (row) => placement(row) },
    {
      key: "period",
      header: "السنة/الفصل",
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="dir-ltr text-xs text-muted-foreground">{row.academicYearLabel}</span>
          <span className="text-sm text-foreground">{row.semesterLabel}</span>
        </div>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "instructor",
      header: "أستاذ المقرر",
      cell: (row) => row.instructorName ?? "—",
      hiddenOnMobile: true,
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
  ];

  return (
    <AcademicManager<AcademicCourseOffering>
      entity="course_offering"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["courseId"]}
      caption="الطرح الأكاديمي"
      entityName="طرح"
      addLabel="إضافة طرح"
      searchText={(row) =>
        [
          row.courseName,
          row.courseCode,
          row.majorName,
          row.levelName,
          row.cohortName ?? "",
          row.sectionCode ?? "",
          row.academicYearLabel,
          row.semesterLabel,
          row.instructorName ?? "",
        ].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        courseId: row.courseId,
        majorId: row.majorId,
        levelId: row.levelId,
        cohortId: row.cohortId ?? "",
        sectionId: row.sectionId ?? "",
        academicYearId: row.academicYearId,
        semesterId: row.semesterId,
        instructorName: row.instructorName ?? "",
        status: row.status,
      })}
      emptyValues={{
        courseId: firstCourse?.id ?? "",
        majorId: "",
        levelId: "",
        cohortId: "",
        sectionId: "",
        academicYearId: firstYear?.id ?? "",
        semesterId: firstSemester?.id ?? "",
        instructorName: "",
        status: "active",
      }}
      emptyTitle="لا توجد طروح"
      emptyDescription="أضف طرحاً لمقرر: اختر السنة والفصل، ثم التخصص والمستوى، مع دفعة/شعبة اختياريتين."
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
