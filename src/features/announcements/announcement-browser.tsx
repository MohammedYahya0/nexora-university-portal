"use client";

import { useMemo, useState } from "react";
import { Megaphone } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Pagination } from "@/components/navigation/pagination";
import { AnnouncementCard } from "@/components/ui/announcement-card";
import { SearchInput } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Announcement, AnnouncementCategory } from "@/types";
import { announcementCategoryLabels } from "@/data/mock/announcements";

const PAGE_SIZE = 6;

const categories = Object.keys(announcementCategoryLabels) as AnnouncementCategory[];

export interface AnnouncementBrowserProps {
  announcements: Announcement[];
}

/**
 * متصفح إعلانات محلي: تصفية بالتصنيف + بحث نصي + ترقيم صفحات.
 * كل المنطق على العميل لأن البيانات تجريبية محلية.
 */
export function AnnouncementBrowser({ announcements }: AnnouncementBrowserProps) {
  const [category, setCategory] = useState<AnnouncementCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const normalized = query.trim();

    return announcements.filter((item) => {
      const matchesCategory = category === "all" || item.category === category;
      const matchesQuery =
        normalized.length === 0 ||
        item.title.includes(normalized) ||
        item.body.includes(normalized) ||
        item.author.includes(normalized);

      return matchesCategory && matchesQuery;
    });
  }, [announcements, category, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div
          role="group"
          aria-label="تصفية الإعلانات حسب التصنيف"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={category === "all"}
            onClick={() => {
              setCategory("all");
              setPage(1);
            }}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              category === "all"
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            الكل
          </button>

          {categories.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={category === key}
              onClick={() => {
                setCategory(key);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                category === key
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {announcementCategoryLabels[key]}
            </button>
          ))}
        </div>

        <div className="max-w-md">
          <label htmlFor="announcements-search" className="sr-only">
            البحث في الإعلانات
          </label>
          <SearchInput
            id="announcements-search"
            value={query}
            onClear={() => {
              setQuery("");
              setPage(1);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ابحث في عنوان الإعلان أو نصه…"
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
          title="لا توجد إعلانات مطابقة"
          description="جرّب تغيير التصنيف أو مسح كلمة البحث لعرض إعلانات أخرى."
        />
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pageItems.map((announcement) => (
              <li key={announcement.id}>
                <AnnouncementCard announcement={announcement} level={2} />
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
