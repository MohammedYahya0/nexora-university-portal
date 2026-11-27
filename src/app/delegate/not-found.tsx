import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

/** صفحة «غير موجود» داخل مساحة المندوب. */
export default function DelegateNotFound() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="العنصر غير موجود"
        breadcrumbs={[
          { label: "مساحة المندوب", href: "/delegate" },
          { label: "غير موجود" },
        ]}
      />
      <EmptyState
        title="تعذّر العثور على هذا العنصر"
        description="قد يكون السجل غير موجود، أو خارج نطاق تكليفك، أو تغيّر رابطه. تحقّق من الرابط أو ارجع إلى لوحة المندوب."
        icon={<SearchX />}
        action={
          <Button href="/delegate" variant="accent">
            العودة إلى لوحة المندوب
          </Button>
        }
      />
    </div>
  );
}
