import { createElement } from "react";
import Link from "next/link";
import { CalendarDays, Pin, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";
import { formatDate, formatRelativeTime, REFERENCE_NOW } from "@/lib/format";
import type { Announcement } from "@/types";
import { StatusBadge, priorityTone } from "./status-badge";
import {
  announcementCategoryLabels,
  announcementPriorityLabels,
} from "@/data/mock/announcements";

export interface AnnouncementCardProps {
  announcement: Announcement;
  /** رابط التفاصيل إن وُجد */
  href?: string;
  /** تقصير النص لعرضه في القوائم */
  clamp?: boolean;
  className?: string;
  /** مستوى عنوان الإعلان. الافتراضي `3`؛ استخدم `2` في صفحات القوائم. */
  level?: HeadingLevel;
}

export function AnnouncementCard({
  announcement,
  href,
  clamp = true,
  className,
  level = 3,
}: AnnouncementCardProps) {
  const isPinned = announcement.pinned;

  const body = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="accent">
          {announcementCategoryLabels[announcement.category]}
        </StatusBadge>

        <StatusBadge tone={priorityTone[announcement.priority] ?? "neutral"}>
          {announcementPriorityLabels[announcement.priority]}
        </StatusBadge>

        {isPinned && (
          <StatusBadge tone="primary" icon={<Pin aria-hidden="true" />}>
            مثبّت
          </StatusBadge>
        )}
      </div>

      {createElement(
        headingTag(level),
        { className: "text-base font-semibold leading-snug text-foreground" },
        announcement.title,
      )}

      <p
        className={cn(
          "text-sm leading-relaxed text-muted-foreground",
          clamp && "line-clamp-3",
        )}
      >
        {announcement.body}
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <UserRound className="size-3.5" aria-hidden="true" />
          {announcement.author}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          <time dateTime={announcement.publishedAt}>
            {formatDate(announcement.publishedAt)}
          </time>
        </span>
        {/* بيانات عرض تجريبية مثبّتة حول 2026-11-15؛ مرجع صريح يحفظ ثبات العرض المسبق. */}
        <span>{formatRelativeTime(announcement.publishedAt, REFERENCE_NOW)}</span>
      </div>
    </>
  );

  const classes = cn(
    "flex flex-col gap-2.5 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-card",
    href && "transition-colors hover:border-accent/40 hover:bg-muted/40",
    className,
  );

  if (href) {
    return (
      <article>
        <Link href={href} className={classes}>
          {body}
        </Link>
      </article>
    );
  }

  return <article className={classes}>{body}</article>;
}
