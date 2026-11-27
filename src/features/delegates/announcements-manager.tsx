"use client";

import { Pin } from "lucide-react";
import { StatusBadge, priorityTone } from "@/components/ui/status-badge";
import { CrudManager, type CrudFieldSpec } from "@/features/shared/crud-manager";
import { nextRowId } from "@/features/shared/row-id";
import { formatDate } from "@/lib/format";
import { announcementCategoryLabels, announcementPriorityLabels } from "@/data/mock";
import type { Column } from "@/components/tables/data-table";
import type { Announcement, AnnouncementCategory, AnnouncementPriority } from "@/types";

export interface AnnouncementsManagerProps {
  announcements: Announcement[];
}

const categoryKeys = Object.keys(announcementCategoryLabels) as AnnouncementCategory[];
const priorityKeys = Object.keys(announcementPriorityLabels) as AnnouncementPriority[];

export function AnnouncementsManager({ announcements }: AnnouncementsManagerProps) {
  const fields: CrudFieldSpec[] = [
    { key: "title", label: "عنوان الإعلان", required: true, fullWidth: true },
    {
      key: "body",
      label: "نص الإعلان",
      type: "textarea",
      required: true,
      fullWidth: true,
      placeholder: "اكتب نص الإعلان الموجّه للطلاب…",
    },
    {
      key: "category",
      label: "التصنيف",
      type: "select",
      required: true,
      options: categoryKeys.map((key) => ({ value: key, label: announcementCategoryLabels[key] })),
    },
    {
      key: "priority",
      label: "الأولوية",
      type: "select",
      required: true,
      options: priorityKeys.map((key) => ({ value: key, label: announcementPriorityLabels[key] })),
    },
    { key: "audience", label: "الجهة المستهدفة", required: true, placeholder: "مثال: المستوى الرابع" },
    { key: "author", label: "الناشر", required: true, placeholder: "مثال: مندوب الدفعة" },
    { key: "publishedAt", label: "تاريخ النشر", type: "date", ltr: true, required: true },
    {
      key: "pinned",
      label: "تثبيت الإعلان",
      type: "select",
      options: [
        { value: "no", label: "غير مثبّت" },
        { value: "yes", label: "مثبّت في الأعلى" },
      ],
    },
  ];

  const columns: Column<Announcement>[] = [
    {
      key: "title",
      header: "العنوان",
      primary: true,
      cell: (row) => (
        <div className="flex items-center gap-2">
          {row.pinned && <Pin className="size-3.5 shrink-0 text-accent" aria-hidden="true" />}
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
        </div>
      ),
    },
    {
      key: "category",
      header: "التصنيف",
      cell: (row) => (
        <StatusBadge tone="accent" withIcon={false}>
          {announcementCategoryLabels[row.category]}
        </StatusBadge>
      ),
    },
    {
      key: "priority",
      header: "الأولوية",
      cell: (row) => (
        <StatusBadge tone={priorityTone[row.priority] ?? "neutral"} withIcon={false}>
          {announcementPriorityLabels[row.priority]}
        </StatusBadge>
      ),
    },
    { key: "audience", header: "الجهة", cell: (row) => row.audience, hiddenOnMobile: true },
    { key: "author", header: "الناشر", cell: (row) => row.author, hiddenOnMobile: true },
    {
      key: "publishedAt",
      header: "تاريخ النشر",
      cell: (row) => <span className="text-xs text-muted-foreground">{formatDate(row.publishedAt)}</span>,
    },
  ];

  return (
    <CrudManager<Announcement>
      initialRows={announcements}
      columns={columns}
      fields={fields}
      caption="إعلانات المندوب"
      entityName="إعلان"
      searchText={(row) => [row.title, row.body, row.author, row.audience].join(" ")}
      searchPlaceholder="ابحث في الإعلانات…"
      emptyTitle="لا توجد إعلانات"
      emptyDescription="أضف إعلاناً جديداً لنشره على مستوى التكليف."
      addLabel="إضافة إعلان"
      emptyValues={{
        title: "",
        body: "",
        category: "academic",
        priority: "normal",
        audience: "",
        author: "",
        publishedAt: "2026-11-15",
        pinned: "no",
      }}
      toValues={(row) => ({
        title: row.title,
        body: row.body,
        category: row.category,
        priority: row.priority,
        audience: row.audience,
        author: row.author,
        publishedAt: row.publishedAt.slice(0, 10),
        pinned: row.pinned ? "yes" : "no",
      })}
      fromValues={(values, existing) => ({
        id: existing?.id ?? nextRowId("ann"),
        title: values.title ?? "",
        body: values.body ?? "",
        category: (values.category as AnnouncementCategory) ?? "academic",
        priority: (values.priority as AnnouncementPriority) ?? "normal",
        audience: values.audience ?? "",
        author: values.author ?? "",
        publishedAt: values.publishedAt ?? "2026-11-15",
        pinned: values.pinned === "yes",
      })}
      footnote="نشر الإعلانات فعلياً غير مفعّل في هذه المرحلة؛ التغييرات محلية للعرض فقط."
    />
  );
}
