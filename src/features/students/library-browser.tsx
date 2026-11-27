"use client";

import { useMemo, useState } from "react";
import { Library } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Pagination } from "@/components/navigation/pagination";
import { ResourceCard } from "@/components/ui/resource-card";
import { SearchInput } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { resourceTypeLabel } from "@/lib/status-labels";
import type { Course, ResourceItem, ResourceType } from "@/types";

const PAGE_SIZE = 6;

const typeKeys: ResourceType[] = ["lecture", "document", "video", "link"];

export interface LibraryBrowserProps {
  resources: ResourceItem[];
  courses: Course[];
}

export function LibraryBrowser({ resources, courses }: LibraryBrowserProps) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ResourceType | "all">("all");
  const [page, setPage] = useState(1);

  const courseById = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses]);

  const filtered = useMemo(() => {
    const normalized = query.trim();

    return resources.filter((item) => {
      const matchesType = type === "all" || item.type === type;
      const course = courseById.get(item.courseId);
      const matchesQuery =
        normalized.length === 0 ||
        item.title.includes(normalized) ||
        item.description.includes(normalized) ||
        item.uploadedBy.includes(normalized) ||
        (course?.title.includes(normalized) ?? false) ||
        (course?.code.includes(normalized) ?? false);

      return matchesType && matchesQuery;
    });
  }, [resources, courseById, type, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div
          role="group"
          aria-label="تصفية الملفات حسب النوع"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={type === "all"}
            onClick={() => {
              setType("all");
              setPage(1);
            }}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              type === "all"
                ? "border-accent bg-accent text-accent-foreground"
                : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            الكل
          </button>

          {typeKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={type === key}
              onClick={() => {
                setType(key);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                type === key
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {resourceTypeLabel(key)}
            </button>
          ))}
        </div>

        <div className="max-w-md">
          <label htmlFor="library-search" className="sr-only">
            البحث في الملفات
          </label>
          <SearchInput
            id="library-search"
            value={query}
            onClear={() => {
              setQuery("");
              setPage(1);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ابحث بعنوان الملف أو المقرر أو الأستاذ…"
            aria-label="البحث في الملفات"
          />
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite">
          عدد النتائج: {filtered.length}
        </p>
      </div>

      {pageItems.length === 0 ? (
        <EmptyState
          icon={<Library />}
          title="لا توجد ملفات مطابقة"
          description="جرّب تغيير نوع الملف أو مسح كلمة البحث لعرض ملفات أخرى."
        />
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageItems.map((resource) => {
              const course = courseById.get(resource.courseId);
              return (
                <li key={resource.id}>
                  <ResourceCard
                    resource={resource}
                    courseCode={course?.code ?? "—"}
                    courseTitle={course?.title ?? "مقرر غير معروف"}
                    level={2}
                  />
                </li>
              );
            })}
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
