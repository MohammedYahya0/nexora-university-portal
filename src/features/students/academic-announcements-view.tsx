"use client";

/**
 * متصفح إعلانات الطالب من بيانات حقيقية — المرحلة الرابعة (H).
 *
 * يعرض الإعلانات المنشورة التي تسمح بها RLS، مع بحث وتصفية حسب الأولوية.
 * لا يُعرض تصنيف أو تثبيت تجريبي لأنهما غير موجودين في سجل الإعلانات.
 */

import { useMemo, useState } from "react";
import { Megaphone, UserRound } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Pagination } from "@/components/navigation/pagination";
import { SearchInput } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatRelativeTime } from "@/lib/format";
import { announcementAudienceLabel, announcementPriorityLabel } from "@/lib/status-labels";
import { cn } from "@/lib/utils";
import type { AcademicAnnouncement } from "@/types/academic";

const PAGE_SIZE = 6;
const PRIORITIES = ["urgent", "high", "normal", "low"] as const;

const priorityTone = {
  urgent: "danger",
  high: "warning",
  normal: "info",
  low: "neutral",
} as const;

function AnnouncementItem({ announcement }: { announcement: AcademicAnnouncement }) {
  return (
    <article className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="accent" withIcon={false}>
          {announcementAudienceLabel(announcement.audienceScope)}
        </StatusBadge>
        <StatusBadge tone={priorityTone[announcement.priority] ?? "neutral"} withIcon={false}>
          {announcementPriorityLabel(announcement.priority)}
        </StatusBadge>
        <span className="text-xs text-muted-foreground">{announcement.audienceSummary}</span>
      </div>

      <h3 className="text-base font-semibold leading-snug text-foreground">
        {announcement.title}
      </h3>
      <p className="leading-relaxed text-sm text-muted-foreground">{announcement.body}</p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
        {announcement.createdByName && (
          <span className="inline-flex items-center gap-1.5">
            <UserRound className="size-3.5 shrink-0" aria-hidden="true" />
            {announcement.createdByName}
          </span>
        )}
        {announcement.publishedAt && (
          <>
            <span>
              <time dateTime={announcement.publishedAt}>{formatDate(announcement.publishedAt)}</time>
            </span>
            <span>{formatRelativeTime(announcement.publishedAt)}</span>
          </>
        )}
      </div>
    </article>
  );
}

export function AcademicAnnouncementsView({
  announcements,
}: {
  announcements: AcademicAnnouncement[];
}) {
  const [priority, setPriority] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return announcements.filter((item) => {
      if (priority !== "all" && item.priority !== priority) return false;
      if (normalized.length === 0) return true;
      return (
        item.title.toLocaleLowerCase().includes(normalized) ||
        item.body.toLocaleLowerCase().includes(normalized) ||
        (item.createdByName ?? "").toLocaleLowerCase().includes(normalized) ||
        item.audienceSummary.toLocaleLowerCase().includes(normalized)
      );
    });
  }, [announcements, priority, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div
          role="group"
          aria-label="تصفية الإعلانات حسب الأولوية"
          className="flex flex-wrap items-center gap-2"
        >
          {[{ value: "all", label: "الكل" }].concat(
            PRIORITIES.map((key) => ({ value: key, label: announcementPriorityLabel(key) })),
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={priority === option.value}
              onClick={() => {
                setPriority(option.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                priority === option.value
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="max-w-md">
          <label htmlFor="announcement-search" className="sr-only">
            البحث في الإعلانات
          </label>
          <SearchInput
            id="announcement-search"
            value={query}
            onClear={() => {
              setQuery("");
              setPage(1);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ابحث بعنوان الإعلان أو نصه…"
            aria-label="البحث في الإعلانات"
          />
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          عدد النتائج: {filtered.length}
        </p>
      </div>

      {pageItems.length === 0 ? (
        <EmptyState
          icon={<Megaphone />}
          title="لا إعلانات مطابقة"
          description="لا توجد إعلانات منشورة ضمن نطاقك بهذه التصفية. جرّب مسح البحث أو تغيير الأولوية."
        />
      ) : (
        <>
          <ul className="grid gap-4 lg:grid-cols-2">
            {pageItems.map((announcement) => (
              <li key={announcement.id}>
                <AnnouncementItem announcement={announcement} />
              </li>
            ))}
          </ul>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}
    </div>
  );
}
