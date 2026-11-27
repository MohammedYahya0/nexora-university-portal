"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";

/**
 * حدّ خطأ مساحة المندوب. لا تُعرض تفاصيل داخلية للمستخدم؛ القرار الأمني
 * النهائي يبقى لـRLS في قاعدة البيانات.
 */
export default function DelegateError({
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
        title="مساحة المندوب"
        breadcrumbs={[
          { label: "الواجهة العامة", href: "/" },
          { label: "مساحة المندوب" },
        ]}
      />
      <ErrorState
        title="تعذّر تحميل هذه الصفحة"
        description="حدث خطأ أثناء قراءة البيانات ضمن نطاق تكليفك. أعد المحاولة، وإن استمرت المشكلة فتحقّق من اتصالك وتهيئة البيئة."
        onRetry={retry}
      />
    </div>
  );
}
