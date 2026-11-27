"use client";

/**
 * مكتبة الطالب من صفوف حقيقية — المرحلة الرابعة (H).
 *
 * البحث والتصفية محليان على الصفوف التي أعادتها RLS. التنزيل يتم عبر إجراء
 * خادم يتحقق من الصلاحية وينشئ رابطاً موقّعاً قصير العمر (لا مسارات في العميل).
 */

import { useMemo, useState } from "react";
import { Library } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Pagination } from "@/components/navigation/pagination";
import { SearchInput } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { ResourceDownloadButton } from "@/features/students/resource-download-button";
import { formatDate, formatFileSize } from "@/lib/format";
import { resourceTypeLabel } from "@/lib/status-labels";
import { cn } from "@/lib/utils";
import type { AcademicResource } from "@/types/academic";

const PAGE_SIZE = 6;
const RESOURCE_TYPES = [
  "lecture",
  "summary",
  "reference",
  "book",
  "assignment",
  "sample",
  "other",
] as const;

function ResourceItem({ resource }: { resource: AcademicResource }) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="accent" withIcon={false}>
          {resourceTypeLabel(resource.resourceType)}
        </StatusBadge>
        {resource.courseCode && (
          <span className="dir-ltr rounded bg-muted px-1.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
            {resource.courseCode}
          </span>
        )}
      </div>

      <h3 className="text-sm font-semibold leading-snug text-foreground">{resource.title}</h3>
      {resource.description && (
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {resource.description}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{resource.scopeSummary}</p>

      <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="truncate">{resource.uploadedByName ?? "—"}</span>
          <time dateTime={resource.createdAt}>{formatDate(resource.createdAt)}</time>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="tabular-nums">{formatFileSize(resource.fileSize)}</span>
          <span className="w-28">
            <ResourceDownloadButton resourceId={resource.id} />
          </span>
        </div>
      </div>
    </article>
  );
}

export function AcademicLibraryView({ resources }: { resources: AcademicResource[] }) {
  const [type, setType] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return resources.filter((item) => {
      if (type !== "all" && item.resourceType !== type) return false;
      if (normalized.length === 0) return true;
      return (
        item.title.toLocaleLowerCase().includes(normalized) ||
        (item.description ?? "").toLocaleLowerCase().includes(normalized) ||
        (item.courseName ?? "").toLocaleLowerCase().includes(normalized) ||
        (item.courseCode ?? "").toLocaleLowerCase().includes(normalized) ||
        (item.uploadedByName ?? "").toLocaleLowerCase().includes(normalized)
      );
    });
  }, [resources, type, query]);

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
          {[{ value: "all", label: "الكل" }].concat(
            RESOURCE_TYPES.map((key) => ({ value: key, label: resourceTypeLabel(key) })),
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={type === option.value}
              onClick={() => {
                setType(option.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
                type === option.value
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="max-w-md">
          <label htmlFor="student-library-search" className="sr-only">
            البحث في الملفات
          </label>
          <SearchInput
            id="student-library-search"
            value={query}
            onClear={() => {
              setQuery("");
              setPage(1);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="ابحث بعنوان الملف أو المقرر أو الرافع…"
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
          title="لا ملفات مطابقة"
          description="لا توجد ملفات ضمن نطاقك بهذه التصفية. جرّب مسح البحث أو اختيار نوع آخر."
        />
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageItems.map((resource) => (
              <li key={resource.id}>
                <ResourceItem resource={resource} />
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
