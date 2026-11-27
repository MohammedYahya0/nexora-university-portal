"use client";

/**
 * مدير أحداث التقويم الأكاديمي (`academic_calendar_events`) — المرحلة الرابعة (G).
 *
 * يعيد استخدام المدير العام المتصل بقاعدة البيانات (`AcademicManager`).
 * يُنشأ الحدث دائماً كمسودة، والنشر إجراء صريح منفصل بصلاحية `calendar.publish`.
 * الحقول الزمنية تُعامل كتوقيت معياري (UTC) صراحةً لتفادي الإزاحة الصامتة
 * بين `datetime-local` و`timestamptz`.
 */

import type { Column } from "@/components/tables/data-table";
import {
  AcademicManager,
  type AcademicDetail,
  type AcademicFilter,
  type AcademicSort,
} from "@/features/shared/academic-manager";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import {
  CALENDAR_EVENT_STATUS_OPTIONS,
  CALENDAR_EVENT_TYPE_OPTIONS,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { formatDate } from "@/lib/format";
import { calendarEventTypeLabel } from "@/lib/status-labels";
import type { AcademicCalendarEvent } from "@/types/academic";
import { CalendarPublishButton } from "./calendar-publish-button";

/** خيار مبسّط في قوائم اختيار النطاق. */
export interface ScopeOption {
  value: string;
  label: string;
  parentId?: string | null;
}

export interface CalendarScopeOptions {
  universities: ScopeOption[];
  academicYears: ScopeOption[];
  semesters: ScopeOption[];
  colleges: ScopeOption[];
  majors: ScopeOption[];
  levels: ScopeOption[];
  cohorts: ScopeOption[];
}

const sortOptions: AcademicSort<AcademicCalendarEvent>[] = [
  {
    value: "start",
    label: "الموعد",
    compare: (a, b) => a.startsAt.localeCompare(b.startsAt),
  },
  {
    value: "title",
    label: "العنوان",
    compare: (a, b) => a.title.localeCompare(b.title, "ar"),
  },
  {
    value: "type",
    label: "النوع",
    compare: (a, b) => a.eventType.localeCompare(b.eventType),
  },
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
];

/** من ISO (timestamptz) إلى قيمة حقل `datetime-local` بالتوقيت المعياري. */
function toInputInstant(value: string | null): string {
  return value ? value.slice(0, 16) : "";
}

function whenLabel(row: AcademicCalendarEvent): string {
  const start = `${formatDate(row.startsAt)} — ${row.allDay ? "طوال اليوم" : ""}`.trim();
  if (!row.endsAt) return start;
  const sameDay = row.endsAt.slice(0, 10) === row.startsAt.slice(0, 10);
  return sameDay ? start : `${start} ← ${formatDate(row.endsAt)}`;
}

function detailFields(row: AcademicCalendarEvent): AcademicDetail[] {
  return [
    { label: "العنوان", value: row.title },
    { label: "النوع", value: row.typeLabel },
    { label: "الوصف", value: row.description ?? "—" },
    { label: "البداية", value: <span className="dir-ltr">{row.startsAt}</span> },
    { label: "النهاية", value: row.endsAt ? <span className="dir-ltr">{row.endsAt}</span> : "—" },
    { label: "طوال اليوم", value: row.allDay ? "نعم" : "لا" },
    { label: "النطاق", value: row.scopeSummary },
    { label: "السنة الأكاديمية", value: row.academicYearLabel ?? "—" },
    { label: "الفصل الدراسي", value: row.semesterLabel ?? "—" },
    { label: "الجامعة", value: row.universityName },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    {
      label: "تاريخ النشر",
      value: row.publishedAt ? formatDate(row.publishedAt) : "—",
    },
    { label: "أُنشئ بواسطة", value: row.createdByName ?? "—" },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

/** خيارات تابعة حسب الاختيار الحالي (سلسلة النطاق). */
function childrenOf(options: ScopeOption[], parentKey: string, values: Record<string, string>) {
  const parent = values[parentKey] ?? "";
  if (!parent) return options;
  return options.filter((option) => !option.parentId || option.parentId === parent);
}

export interface CalendarManagerProps {
  rows: AcademicCalendarEvent[];
  scopeOptions: CalendarScopeOptions;
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
  canPublish: boolean;
}

export function CalendarManager({
  rows,
  scopeOptions,
  canCreate,
  canUpdate,
  canArchive,
  canPublish,
}: CalendarManagerProps) {
  const fieldsForValues = (values: Record<string, string>): CrudFieldSpec[] => {
    const universityId = values.universityId ?? "";
    const colleges = universityId
      ? scopeOptions.colleges.filter(
          (option) => !option.parentId || option.parentId === universityId,
        )
      : scopeOptions.colleges;

    return [
      {
        key: "universityId",
        label: "الجامعة",
        type: "select",
        required: true,
        options: scopeOptions.universities,
        hint: "ثابتة عند التعديل. حدث عموم الجامعة يترك بقية النطاق فارغاً.",
      },
      {
        key: "title",
        label: "العنوان",
        type: "text",
        required: true,
        hint: "٢–٢٠٠ حرف.",
      },
      {
        key: "eventType",
        label: "نوع الحدث",
        type: "select",
        required: true,
        options: CALENDAR_EVENT_TYPE_OPTIONS,
      },
      {
        key: "description",
        label: "الوصف (اختياري)",
        type: "textarea",
        fullWidth: true,
        hint: "حتى ٥٠٠٠ حرف.",
      },
      {
        key: "startsAt",
        label: "تاريخ ووقت البداية (UTC)",
        type: "datetime-local",
        required: true,
        ltr: true,
        hint: "يُخزَّن بالتوقيت المعياري (UTC) كما يُعرض هنا.",
      },
      {
        key: "endsAt",
        label: "تاريخ ووقت النهاية (UTC، اختياري)",
        type: "datetime-local",
        ltr: true,
      },
      {
        key: "allDay",
        label: "طوال اليوم",
        type: "select",
        options: [
          { value: "false", label: "لا" },
          { value: "true", label: "نعم" },
        ],
      },
      {
        key: "academicYearId",
        label: "السنة الأكاديمية (اختياري)",
        type: "select",
        options: scopeOptions.academicYears,
      },
      {
        key: "semesterId",
        label: "الفصل الدراسي (اختياري)",
        type: "select",
        options: childrenOf(scopeOptions.semesters, "academicYearId", values),
        hint: "الفصل يتطلب تحديد السنة الأكاديمية.",
      },
      {
        key: "collegeId",
        label: "الكلية (اختياري)",
        type: "select",
        options: colleges,
      },
      {
        key: "majorId",
        label: "التخصص (اختياري)",
        type: "select",
        options: childrenOf(scopeOptions.majors, "collegeId", values),
        hint: "التخصص يتطلب تحديد الكلية.",
      },
      {
        key: "levelId",
        label: "المستوى (اختياري)",
        type: "select",
        options: childrenOf(scopeOptions.levels, "majorId", values),
        hint: "المستوى يتطلب تحديد التخصص.",
      },
      {
        key: "cohortId",
        label: "الدفعة (اختياري)",
        type: "select",
        options: childrenOf(scopeOptions.cohorts, "levelId", values),
        hint: "الدفعة تتطلب تحديد المستوى.",
      },
    ];
  };

  const filters: AcademicFilter<AcademicCalendarEvent>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: Array.from(
        new Map(rows.map((row) => [row.universityId, row.universityName])).entries(),
      ).map(([value, label]) => ({ value, label })),
      match: (row, value) => row.universityId === value,
    },
    {
      key: "type",
      label: "النوع",
      options: CALENDAR_EVENT_TYPE_OPTIONS,
      match: (row, value) => row.eventType === value,
    },
    {
      key: "college",
      label: "الكلية",
      options: Array.from(
        new Map(
          rows
            .filter((row) => row.collegeId && row.collegeName)
            .map((row) => [row.collegeId as string, row.collegeName as string]),
        ).entries(),
      ).map(([value, label]) => ({ value, label })),
      match: (row, value) => row.collegeId === value,
    },
  ];

  const columns: Column<AcademicCalendarEvent>[] = [
    {
      key: "title",
      header: "الحدث",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
          <span className="text-xs text-muted-foreground">{row.scopeSummary}</span>
        </div>
      ),
    },
    {
      key: "type",
      header: "النوع",
      cell: (row) => calendarEventTypeLabel(row.eventType),
      hiddenOnMobile: true,
    },
    { key: "when", header: "الموعد", cell: (row) => whenLabel(row) },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => <AcademicStatusBadge status={row.status} />,
    },
  ];

  return (
    <AcademicManager<AcademicCalendarEvent>
      entity="calendar_event"
      rows={rows}
      columns={columns}
      fields={[]}
      fieldsForValues={fieldsForValues}
      parentKeys={["universityId"]}
      caption="أحداث التقويم الأكاديمي"
      entityName="حدث تقويم"
      addLabel="إضافة حدث"
      searchText={(row) =>
        [row.title, row.description ?? "", row.scopeSummary, row.typeLabel, row.universityName].join(
          " ",
        )
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        universityId: row.universityId,
        title: row.title,
        eventType: row.eventType,
        description: row.description ?? "",
        startsAt: toInputInstant(row.startsAt),
        endsAt: toInputInstant(row.endsAt),
        allDay: String(row.allDay),
        academicYearId: row.academicYearId ?? "",
        semesterId: row.semesterId ?? "",
        collegeId: row.collegeId ?? "",
        majorId: row.majorId ?? "",
        levelId: row.levelId ?? "",
        cohortId: row.cohortId ?? "",
      })}
      emptyValues={{
        universityId: scopeOptions.universities[0]?.value ?? "",
        title: "",
        eventType: "event",
        description: "",
        startsAt: "",
        endsAt: "",
        allDay: "false",
        academicYearId: "",
        semesterId: "",
        collegeId: "",
        majorId: "",
        levelId: "",
        cohortId: "",
      }}
      emptyTitle="لا توجد أحداث تقويم"
      emptyDescription="أضف حدثاً أكاديمياً وحدّد نطاقه. يُنشأ كمسودة ثم يُنشر بصلاحية منفصلة."
      statusOptions={CALENDAR_EVENT_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
      rowActions={(row) =>
        canPublish && row.status !== "published" && row.status !== "archived" ? (
          <CalendarPublishButton id={row.id} title={row.title} />
        ) : null
      }
    />
  );
}
