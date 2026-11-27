"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";

/**
 * حدّ خطأ مساحة الطالب (Next.js `error.tsx`).
 * لا تُعرض تفاصيل داخلية للمستخدم؛ تُطبع في الطرفية فقط. القرار الأمني
 * النهائي يبقى لـRLS في قاعدة البيانات.
 */
export default function StudentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="مساحة الطالب"
        breadcrumbs={[
          { label: "الواجهة العامة", href: "/" },
          { label: "مساحة الطالب" },
        ]}
      />
      <ErrorState
        title="تعذّر تحميل هذه الصفحة"
        description="حدث خطأ أثناء قراءة بياناتك من قاعدة البيانات. أعد المحاولة، وإن استمرت المشكلة فتحقّق من اتصالك وتهيئة البيئة."
        onRetry={retry}
      />
    </div>
  );
}
