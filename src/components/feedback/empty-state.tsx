import { createElement, type ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  /**
   * مستوى عنوان الحالة. الافتراضي `2` لأن حالة الفراغ تمثل عادةً قسماً
   * كاملاً على مستوى الصفحة.
   */
  level?: HeadingLevel;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
  level = 2,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground [&>svg]:size-6"
      >
        {icon ?? <Inbox />}
      </span>

      {createElement(
        headingTag(level),
        { className: "text-base font-semibold text-foreground" },
        title,
      )}

      {description && (
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      )}

      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
