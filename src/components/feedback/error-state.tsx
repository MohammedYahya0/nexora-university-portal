"use client";

import { createElement } from "react";
import { RotateCcw, TriangleExclamationPoint } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** زر إعادة المحاولة — لا يُعرض إن لم تُمرَّر الدالة */
  onRetry?: () => void;
  retryLabel?: string;
  icon?: ReactNode;
  className?: string;
  /**
   * مستوى عنوان الخطأ. الافتراضي `2` لأن حالة الخطأ تمثل عادةً قسماً
   * كاملاً على مستوى الصفحة.
   */
  level?: HeadingLevel;
}

export function ErrorState({
  title = "تعذّر عرض هذا المحتوى",
  description = "حدث خطأ غير متوقع. يمكنك المحاولة مرة أخرى.",
  onRetry,
  retryLabel = "إعادة المحاولة",
  icon,
  className,
  level = 2,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-danger-surface text-danger-foreground [&>svg]:size-6"
      >
        {icon ?? <TriangleExclamationPoint />}
      </span>

      {createElement(
        headingTag(level),
        { className: "text-base font-semibold text-foreground" },
        title,
      )}
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
