"use client";

import { StatusBadge } from "@/components/ui/status-badge";
import { CrudManager, type CrudFieldSpec } from "@/features/shared/crud-manager";
import { nextRowId } from "@/features/shared/row-id";
import { formatDate, formatNumber } from "@/lib/format";
import { resourceTypeLabels } from "@/data/mock";
import type { Column } from "@/components/tables/data-table";
import type { Course, ResourceItem, ResourceType } from "@/types";

export interface ResourcesManagerProps {
  resources: ResourceItem[];
  courses: Course[];
}

const typeKeys = Object.keys(resourceTypeLabels) as ResourceType[];

export function ResourcesManager({ resources, courses }: ResourcesManagerProps) {
  const courseById = new Map(courses.map((course) => [course.id, course]));

  const fields: CrudFieldSpec[] = [
    { key: "title", label: "عنوان الملف", required: true, fullWidth: true },
    {
      key: "description",
      label: "الوصف",
      type: "textarea",
      required: true,
      fullWidth: true,
    },
    {
      key: "courseId",
      label: "المقرر",
      type: "select",
      required: true,
      options: courses.map((course) => ({
        value: course.id,
        label: `${course.code} — ${course.title}`,
      })),
    },
    {
      key: "type",
      label: "نوع الملف",
      type: "select",
      required: true,
      options: typeKeys.map((key) => ({ value: key, label: resourceTypeLabels[key] })),
    },
    { key: "sizeLabel", label: "الحجم", placeholder: "مثال: 2.4 م.ب", required: true },
    { key: "uploadedBy", label: "المُضيف", placeholder: "مثال: د. سامي الحداد", required: true },
    { key: "uploadedAt", label: "تاريخ الإضافة", type: "date", ltr: true, required: true },
    { key: "downloads", label: "عدد التحميلات", type: "number", ltr: true },
  ];

  const columns: Column<ResourceItem>[] = [
    {
      key: "title",
      header: "الملف",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.title}</span>
          <span className="text-xs text-muted-foreground">{row.uploadedBy}</span>
        </div>
      ),
    },
    {
      key: "course",
      header: "المقرر",
      cell: (row) => (
        <span className="dir-ltr text-xs text-muted-foreground">
          {courseById.get(row.courseId)?.code ?? "—"}
        </span>
      ),
    },
    {
      key: "type",
      header: "النوع",
      cell: (row) => (
        <StatusBadge tone="neutral" withIcon={false}>
          {resourceTypeLabels[row.type]}
        </StatusBadge>
      ),
    },
    { key: "sizeLabel", header: "الحجم", cell: (row) => row.sizeLabel, hiddenOnMobile: true },
    {
      key: "downloads",
      header: "التحميلات",
      align: "end",
      cell: (row) => <span className="tabular-nums">{formatNumber(row.downloads)}</span>,
      hiddenOnMobile: true,
    },
    {
      key: "uploadedAt",
      header: "تاريخ الإضافة",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{formatDate(row.uploadedAt)}</span>
      ),
    },
  ];

  return (
    <CrudManager<ResourceItem>
      initialRows={resources}
      columns={columns}
      fields={fields}
      caption="ملفات ومحاضرات المندوب"
      entityName="ملف"
      searchText={(row) => {
        const course = courseById.get(row.courseId);
        return [row.title, row.description, row.uploadedBy, course?.code, course?.title]
          .filter(Boolean)
          .join(" ");
      }}
      searchPlaceholder="ابحث في الملفات…"
      emptyTitle="لا توجد ملفات"
      emptyDescription="أضف محاضرة أو مستنداً جديداً لطلاب مستواك."
      addLabel="إضافة ملف"
      emptyValues={{
        title: "",
        description: "",
        courseId: courses[0]?.id ?? "",
        type: "lecture",
        sizeLabel: "",
        uploadedBy: "",
        uploadedAt: "2026-11-15",
        downloads: "0",
      }}
      toValues={(row) => ({
        title: row.title,
        description: row.description,
        courseId: row.courseId,
        type: row.type,
        sizeLabel: row.sizeLabel,
        uploadedBy: row.uploadedBy,
        uploadedAt: row.uploadedAt.slice(0, 10),
        downloads: String(row.downloads),
      })}
      fromValues={(values, existing) => ({
        id: existing?.id ?? nextRowId("res"),
        title: values.title ?? "",
        description: values.description ?? "",
        courseId: values.courseId ?? courses[0]?.id ?? "",
        type: (values.type as ResourceType) ?? "lecture",
        sizeLabel: values.sizeLabel ?? "",
        uploadedBy: values.uploadedBy ?? "",
        uploadedAt: values.uploadedAt ?? "2026-11-15",
        downloads: Number(values.downloads ?? "0") || 0,
      })}
      footnote="رفع الملفات إلى تخزين حقيقي غير مفعّل في هذه المرحلة؛ هذه أوصاف للعرض فقط."
    />
  );
}
