import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

/**
 * صفحة «غير موجود» داخل مساحة الإدارة.
 *
 * تُعرض عند استدعاء `notFound()` من صفحات الإدارة (مثل تفاصيل طالب بمعرّف
 * غير موجود أو خارج نطاق المشاهد) أو عند طلب مسار إداري غير معروف.
 */
export default function AdminNotFound() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="العنصر غير موجود"
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin" },
          { label: "غير موجود" },
        ]}
      />
      <EmptyState
        title="تعذّر العثور على هذا العنصر"
        description="قد يكون السجل غير موجود، أو خارج نطاق صلاحيتك، أو تغيّر رابطه. تحقّق من الرابط أو ارجع إلى القائمة."
        icon={<SearchX />}
        action={
          <Button href="/admin" variant="accent">
            العودة إلى لوحة الإدارة
          </Button>
        }
      />
    </div>
  );
}
