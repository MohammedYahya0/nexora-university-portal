import { CardSkeleton, Skeleton } from "@/components/feedback/loading-state";

/**
 * حالة تحميل مساحة الطالب (Next.js `loading.tsx`).
 * تُعرض أثناء قراءة البيانات من قاعدة البيانات، بلا أي بيانات وهمية.
 */
export default function StudentLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <span className="sr-only" role="status" aria-live="polite">
        جارٍ تحميل بيانات مساحة الطالب…
      </span>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-card p-5">
        <Skeleton className="h-4 w-1/3" />
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
