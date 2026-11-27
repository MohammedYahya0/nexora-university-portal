"use client";

/**
 * مدير الإعلانات (`announcements`) — المرحلة الرابعة (المرحلة الفرعية E).
 *
 * يعيد استخدام المدير العام المتصل بقاعدة البيانات (`AcademicManager`) بنفس نمط
 * مديري المقررات والجداول. الإعلان يُنشأ دائماً كمسودة، والنشر إجراء صريح
 * (`AnnouncementPublishButton`) بصلاحية `announcements.publish`. إدارة الجمهور
 * المستهدف في صفحة مخصّصة `/admin/announcements/[id]`. الإخفاء/الإظهار حسب
 * الصلاحية تجربة استخدام فقط، والتفويض النهائي في إجراءات الخادم وفي RLS.
 */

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
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  ANNOUNCEMENT_PRIORITY_OPTIONS,
  ANNOUNCEMENT_STATUS_OPTIONS,
  type ParentOption,
} from "@/features/shared/academic-options";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import { AnnouncementPreview } from "@/features/announcements/announcement-preview";
import { AnnouncementPublishButton } from "@/features/announcements/announcement-publish-button";
import { formatDate } from "@/lib/format";
import {
  announcementAudienceLabel,
  announcementPriorityLabel,
  announcementPriorityTone,
} from "@/lib/status-labels";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  AcademicAnnouncement,
  AcademicAnnouncementAudience,
} from "@/types/academic";

const PRIORITY_ORDER: Record<string, number> = {
  low: 0,
  normal: 1,
  high: 2,
  urgent: 3,
};

const sortOptions: AcademicSort<AcademicAnnouncement>[] = [
  {
    value: "created",
    label: "الأحدث إنشاءً",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
  },
  {
    value: "priority",
    label: "الأولوية",
    compare: (a, b) =>
      (PRIORITY_ORDER[a.priority] ?? 0) - (PRIORITY_ORDER[b.priority] ?? 0),
  },
  { value: "title", label: "العنوان", compare: (a, b) => a.title.localeCompare(b.title, "ar") },
];

/** يحوّل طابعاً زمنياً ISO إلى قيمة حقل تاريخ `YYYY-MM-DD`. */
function toDateInput(value: string | null): string {
  return value ? value.slice(0, 10) : "";
}

/** نص النافذة الزمنية للعرض في القائمة. */
function windowText(row: AcademicAnnouncement): string {
  if (!row.startsAt && !row.endsAt) return "دون نافذة";
  const from = row.startsAt ? formatDate(row.startsAt) : "—";
  const to = row.endsAt ? formatDate(row.endsAt) : "—";
  return `${from} ← ${to}`;
}

function detailFields(row: AcademicAnnouncement): AcademicDetail[] {
  return [
    { label: "الجامعة", value: row.universityName },
    {
      label: "الأولوية",
      value: (
        <StatusBadge tone={announcementPriorityTone(row.priority)} withIcon={false}>
          {announcementPriorityLabel(row.priority)}
        </StatusBadge>
      ),
    },
    { label: "نطاق الجمهور", value: announcementAudienceLabel(row.audienceScope) },
    { label: "ملخّص الجمهور", value: row.audienceSummary },
    { label: "الحالة", value: <AcademicStatusBadge status={row.status} /> },
    { label: "المنشئ", value: row.createdByName ?? "—" },
    {
      label: "تاريخ النشر",
      value: row.publishedAt ? formatDate(row.publishedAt) : "لم يُنشر بعد",
    },
    { label: "النافذة الزمنية", value: windowText(row) },
    { label: "تاريخ الإنشاء", value: formatDate(row.createdAt) },
    { label: "آخر تحديث", value: formatDate(row.updatedAt) },
  ];
}

export interface AnnouncementsManagerProps {
  rows: AcademicAnnouncement[];
  universities: ParentOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
  canPublish: boolean;
  /** النطاق الافتراضي عند الإنشاء (موجّه لمن لا يغطي الجامعة كاملة). */
  defaultAudienceScope?: AcademicAnnouncementAudience;
}

export function AnnouncementsManager({
  rows,
  universities,
  canCreate,
  canUpdate,
  canArchive,
  canPublish,
  defaultAudienceScope = "university",
}: AnnouncementsManagerProps) {
  const universityOptions = universities.map((item) => ({ value: item.id, label: item.name }));

  const fields: CrudFieldSpec[] = [
    {
      key: "universityId",
      label: "الجامعة",
      type: "select",
      required: true,
      options: universityOptions,
    },
    {
      key: "title",
      label: "العنوان",
      required: true,
      fullWidth: true,
      hint: "من ٢ إلى ٢٠٠ حرف.",
    },
    {
      key: "body",
      label: "نص الإعلان",
      type: "textarea",
      required: true,
      fullWidth: true,
      hint: "حتى ١٠٠٠٠ حرف.",
    },
    {
      key: "priority",
      label: "الأولوية",
      type: "select",
      required: true,
      options: ANNOUNCEMENT_PRIORITY_OPTIONS,
    },
    {
      key: "audienceScope",
      label: "نطاق الجمهور",
      type: "select",
      required: true,
      options: ANNOUNCEMENT_AUDIENCE_OPTIONS,
      hint: "«موجّه» يتطلب إضافة جمهور من صفحة الجمهور قبل النشر.",
    },
    {
      key: "startsAt",
      label: "بداية الظهور (اختياري)",
      type: "date",
      ltr: true,
      hint: "إن تُركت فارغة يظهر الإعلان فور نشره.",
    },
    {
      key: "endsAt",
      label: "نهاية الظهور (اختياري)",
      type: "date",
      ltr: true,
      hint: "إن تُركت فارغة يبقى الإعلان ظاهراً بلا نهاية.",
    },
  ];

  const filters: AcademicFilter<AcademicAnnouncement>[] = [
    {
      key: "university",
      label: "الجامعة",
      options: universityOptions,
      match: (row, value) => row.universityId === value,
    },
    {
      key: "priority",
      label: "الأولوية",
      options: ANNOUNCEMENT_PRIORITY_OPTIONS,
      match: (row, value) => row.priority === value,
    },
    {
      key: "audience",
      label: "الجمهور",
      options: ANNOUNCEMENT_AUDIENCE_OPTIONS,
      match: (row, value) => row.audienceScope === value,
    },
  ];

  const columns: Column<AcademicAnnouncement>[] = [
    {
      key: "title",
      header: "الإعلان",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
          <span className="text-xs text-muted-foreground">{row.universityName}</span>
        </div>
      ),
    },
    {
      key: "priority",
      header: "الأولوية",
      cell: (row) => (
        <StatusBadge tone={announcementPriorityTone(row.priority)} withIcon={false}>
          {announcementPriorityLabel(row.priority)}
        </StatusBadge>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "audience",
      header: "الجمهور",
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">
            {announcementAudienceLabel(row.audienceScope)}
          </span>
          <span className="text-xs text-foreground">{row.audienceSummary}</span>
        </div>
      ),
    },
    {
      key: "window",
      header: "النافذة الزمنية",
      cell: (row) => <span className="text-xs text-muted-foreground">{windowText(row)}</span>,
      hiddenOnMobile: true,
    },
    { key: "status", header: "الحالة", cell: (row) => <AcademicStatusBadge status={row.status} /> },
    {
      key: "targets",
      header: "إدارة الجمهور",
      align: "end",
      cell: (row) => (
        <Link
          href={`/admin/announcements/${row.id}`}
          className="rounded text-xs font-medium text-accent transition-colors hover:underline"
        >
          {row.audienceScope === "targeted"
            ? `الجمهور (${row.targetCount})`
            : "عرض التفاصيل"}
        </Link>
      ),
    },
  ];

  return (
    <AcademicManager<AcademicAnnouncement>
      entity="announcement"
      rows={rows}
      columns={columns}
      fields={fields}
      parentKeys={["universityId"]}
      caption="الإعلانات"
      entityName="إعلان"
      addLabel="إضافة إعلان"
      searchText={(row) =>
        [row.title, row.body, row.universityName, row.audienceSummary].join(" ")
      }
      statusOf={(row) => row.status}
      toValues={(row) => ({
        universityId: row.universityId,
        title: row.title,
        body: row.body,
        priority: row.priority,
        audienceScope: row.audienceScope,
        startsAt: toDateInput(row.startsAt),
        endsAt: toDateInput(row.endsAt),
      })}
      emptyValues={{
        universityId: universities[0]?.id ?? "",
        title: "",
        body: "",
        priority: "normal",
        audienceScope: defaultAudienceScope,
        startsAt: "",
        endsAt: "",
      }}
      emptyTitle="لا توجد إعلانات"
      emptyDescription="أنشئ إعلاناً (يُحفظ كمسودة)، ثم انشره بصلاحية النشر. الإعلان الموجّه يتطلب إضافة جمهور من صفحة الجمهور."
      statusOptions={ANNOUNCEMENT_STATUS_OPTIONS}
      canCreate={canCreate}
      canUpdate={canUpdate}
      canArchive={canArchive}
      filters={filters}
      sortOptions={sortOptions}
      detailFields={detailFields}
      detailExtra={(row) => <AnnouncementPreview row={row} />}
      rowActions={(row) =>
        canPublish && row.status === "draft" ? (
          <AnnouncementPublishButton id={row.id} title={row.title} />
        ) : null
      }
    />
  );
}
