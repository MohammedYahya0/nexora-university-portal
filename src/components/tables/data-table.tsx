import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  /** دالة عرض الخلية — تُستدعى مرة لكل صف */
  cell: (row: T) => ReactNode;
  align?: "start" | "center" | "end";
  className?: string;
  /** إخفاء العمود في جدول الشاشات الصغيرة */
  hiddenOnMobile?: boolean;
  /** يُستخدم كعنوان رئيسي في بطاقة الهاتف */
  primary?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  /** وصف الجدول لقارئات الشاشة — مطلوب */
  caption: string;
  emptyState?: ReactNode;
  className?: string;
}

const alignClasses = {
  start: "text-start",
  center: "text-center",
  end: "text-end",
} as const;

/**
 * جدول بيانات متجاوب.
 * على الشاشات المتوسطة وما فوق: جدول عادي.
 * على الهاتف: يتحول إلى بطاقات لتفادي التمرير الأفقي.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  emptyState,
  className,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <div className={className}>{emptyState}</div>;
  }

  const visibleOnMobile = columns.filter((column) => !column.hiddenOnMobile);
  const primaryColumn = columns.find((column) => column.primary) ?? columns[0];

  return (
    <div className={className}>
      {/* جدول للشاشات المتوسطة وما فوق */}
      <div className="hidden w-full overflow-x-auto scrollbar-thin md:block">
        <table className="w-full min-w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border bg-muted/50">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-xs font-semibold text-muted-foreground",
                    alignClasses[column.align ?? "start"],
                    column.className,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className="border-b border-border last:border-0 transition-colors hover:bg-muted/40"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-3 align-middle",
                      alignClasses[column.align ?? "start"],
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* بطاقات للهاتف */}
      <ul className="flex flex-col divide-y divide-border md:hidden">
        {rows.map((row) => (
          <li key={getRowKey(row)} className="flex flex-col gap-3 px-4 py-4">
            {primaryColumn && (
              <div className="text-sm font-semibold text-foreground">
                {primaryColumn.cell(row)}
              </div>
            )}

            <dl className="grid grid-cols-1 gap-2 xs:grid-cols-2">
              {visibleOnMobile
                .filter((column) => column !== primaryColumn)
                .map((column) => (
                  <div key={column.key} className="flex flex-col gap-0.5">
                    <dt className="text-xs text-muted-foreground">{column.header}</dt>
                    <dd className="text-sm text-foreground">{column.cell(row)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
