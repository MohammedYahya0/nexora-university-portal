import { createElement, type ReactNode } from "react";
import { CirclePlay, Download, FileText, Link2, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";
import { formatDate } from "@/lib/format";
import type { ResourceItem, ResourceType } from "@/types";
import { StatusBadge } from "./status-badge";
import { resourceTypeLabels } from "@/data/mock/resources";

const typeIcons: Record<ResourceType, ReactNode> = {
  lecture: <Presentation aria-hidden="true" />,
  document: <FileText aria-hidden="true" />,
  video: <CirclePlay aria-hidden="true" />,
  link: <Link2 aria-hidden="true" />,
};

export interface ResourceCardProps {
  resource: ResourceItem;
  courseCode: string;
  courseTitle: string;
  className?: string;
  /** مستوى عنوان الملف. الافتراضي `3`؛ استخدم `2` في صفحات القوائم. */
  level?: HeadingLevel;
}

export function ResourceCard({
  resource,
  courseCode,
  courseTitle,
  className,
  level = 3,
}: ResourceCardProps) {
  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-accent-50 text-accent-700 dark:bg-accent-900 dark:text-accent-100 [&>svg]:size-5"
        >
          {typeIcons[resource.type]}
        </span>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {createElement(
            headingTag(level),
            { className: "text-sm font-semibold leading-snug text-foreground" },
            resource.title,
          )}
          <p className="line-clamp-2 text-xs text-muted-foreground">{resource.description}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <StatusBadge tone="accent" withIcon={false}>
          {resourceTypeLabels[resource.type]}
        </StatusBadge>
        <span className="dir-ltr rounded bg-muted px-1.5 py-0.5 font-semibold tabular-nums">
          {courseCode}
        </span>
        <span className="truncate">{courseTitle}</span>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
        <span>
          {resource.uploadedBy}
          <span className="mx-1">·</span>
          <time dateTime={resource.uploadedAt}>{formatDate(resource.uploadedAt)}</time>
        </span>
        <span className="tabular-nums">
          {resource.sizeLabel}
          <span className="mx-1">·</span>
          {resource.downloads} تنزيل
        </span>
      </div>

      <button
        type="button"
        disabled
        title="التحميل غير متاح في هذه المرحلة التجريبية"
        className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-border bg-muted text-sm font-medium text-muted-foreground opacity-70"
      >
        <Download className="size-4" aria-hidden="true" />
        تحميل
        <span className="sr-only">— غير متاح في هذه المرحلة التجريبية</span>
      </button>
    </article>
  );
}
