import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LoadingStateProps {
  label?: string;
  className?: string;
  /** ارتفاع أصغر للاستخدام داخل البطاقات */
  compact?: boolean;
}

export function LoadingState({
  label = "جارٍ التحميل…",
  className,
  compact = false,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-3 text-center",
        compact ? "py-6" : "py-12",
        className,
      )}
    >
      <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-accent" />
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

export interface SkeletonProps {
  className?: string;
  /** عدد الأسطر أو الكتل */
  count?: number;
}

export function Skeleton({ className, count = 1 }: SkeletonProps) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={cn("block h-4 w-full animate-pulse rounded bg-muted", className)}
        />
      ))}
    </>
  );
}

/** هيكل تحميل لبطاقة إحصائية أو بطاقة محتوى */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5",
        className,
      )}
    >
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-7 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}
