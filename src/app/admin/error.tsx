"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/feedback/error-state";
import { PageHeader } from "@/components/layout/page-header";

/**
 * حدّ خطأ مساحة الإدارة (Next.js `error.tsx`).
 *
 * يلتقط الأخطاء غير المتوقعة أثناء عرض صفحات الإدارة ويعرض رسالة عربية
 * واضحة مع إمكانية إعادة المحاولة. لا تُعرض تفاصيل داخلية للمستخدم؛ تُطبع
 * في الطرفية فقط. القرار الأمني النهائي يبقى لـRLS في قاعدة البيانات.
 */
export default function AdminError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    // تسجيل الخطأ في الطرفية فقط — بلا كشف تفاصيل داخلية في الواجهة.
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="لوحة الإدارة"
        breadcrumbs={[
          { label: "الواجهة العامة", href: "/" },
          { label: "لوحة الإدارة" },
        ]}
      />
      <ErrorState
        title="تعذّر تحميل هذه الصفحة"
        description="حدث خطأ أثناء قراءة البيانات من قاعدة البيانات. أعد المحاولة، وإن استمرت المشكلة فتحقّق من تهيئة البيئة والاتصال."
        onRetry={retry}
      />
    </div>
  );
}
