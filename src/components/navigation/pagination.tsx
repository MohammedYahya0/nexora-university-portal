"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** إجمالي العناصر لعرض ملخص النتائج */
  totalItems?: number;
  pageSize?: number;
  className?: string;
}

/** أرقام الصفحات المعروضة حول الصفحة الحالية مع فواصل */
function buildPageList(page: number, totalPages: number): Array<number | "gap"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, page]);
  if (page - 1 > 1) pages.add(page - 1);
  if (page + 1 < totalPages) pages.add(page + 1);

  const sorted = [...pages].sort((a, b) => a - b);
  const result: Array<number | "gap"> = [];

  for (let index = 0; index < sorted.length; index += 1) {
    const current = sorted[index];
    const previous = sorted[index - 1];
    if (current !== undefined && previous !== undefined && current - previous > 1) {
      result.push("gap");
    }
    if (current !== undefined) result.push(current);
  }

  return result;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  pageSize,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = buildPageList(page, totalPages);

  const from = pageSize ? (page - 1) * pageSize + 1 : undefined;
  const to = pageSize && totalItems ? Math.min(page * pageSize, totalItems) : undefined;

  return (
    <nav
      aria-label="التنقل بين الصفحات"
      className={cn(
        "flex flex-col items-center justify-between gap-3 sm:flex-row",
        className,
      )}
    >
      {totalItems !== undefined && from !== undefined && to !== undefined && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          عرض {formatNumber(from)}–{formatNumber(to)} من {formatNumber(totalItems)}
        </p>
      )}

      <ul className="flex items-center gap-1">
        <li>
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="الصفحة السابقة"
            className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-border text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </li>

        {pages.map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className="px-1 text-muted-foreground">
              …
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                onClick={() => onPageChange(item)}
                aria-label={`الصفحة ${item}`}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "flex size-9 items-center justify-center rounded-[var(--radius-control)] border text-sm font-medium tabular-nums transition-colors",
                  item === page
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-foreground hover:bg-muted",
                )}
              >
                {item}
              </button>
            </li>
          ),
        )}

        <li>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            aria-label="الصفحة التالية"
            className="flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-border text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </nav>
  );
}
