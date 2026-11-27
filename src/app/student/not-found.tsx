import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

/** صفحة «غير موجود» داخل مساحة الطالب. */
export default function StudentNotFound() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="العنصر غير موجود"
        breadcrumbs={[
          { label: "مساحة الطالب", href: "/student" },
          { label: "غير موجود" },
        ]}
      />
      <EmptyState
        title="تعذّر العثور على هذا العنصر"
        description="قد يكون السجل غير موجود، أو خارج نطاق انتسابك، أو تغيّر رابطه. تحقّق من الرابط أو ارجع إلى لوحة الطالب."
        icon={<SearchX />}
        action={
          <Button href="/student" variant="accent">
            العودة إلى لوحة الطالب
          </Button>
        }
      />
    </div>
  );
}
