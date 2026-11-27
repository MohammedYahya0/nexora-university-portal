"use client";

/**
 * زر تنزيل محمي لملفات مكتبة الطالب — المرحلة الرابعة (H).
 *
 * لا يُمرَّر أي مسار تخزين من العميل؛ الإجراء على الخادم يتحقق من صف المورد
 * ونطاق الطالب ثم يُنشئ رابطاً موقّعاً قصير العمر. الرابط لا يُخزَّن ولا يُعرض.
 */

import { useTransition } from "react";
import { Download } from "lucide-react";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { createResourceDownloadUrlAction } from "@/features/library/resource-actions";

export function ResourceDownloadButton({ resourceId }: { resourceId: string }) {
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();

  function handleDownload() {
    startTransition(async () => {
      try {
        const result = await createResourceDownloadUrlAction({ id: resourceId });
        if (result.status !== "success") {
          toast({ title: "تعذّر التنزيل", description: result.message, tone: "danger" });
          return;
        }
        // فتح الرابط عبر رابط مؤقت مضمون أكثر من window.open بعد انتظار غير مضمون،
        // لأن حواجز النوافذ المنبثقة قد تحجب النافذة بعد انتهاء إيماء المستخدم.
        const anchor = document.createElement("a");
        anchor.href = result.url;
        anchor.rel = "noopener";
        anchor.download = result.fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } catch {
        toast({
          title: "تعذّر التنزيل",
          description: "حدث خطأ غير متوقع أثناء إنشاء رابط التنزيل. حاول مرة أخرى.",
          tone: "danger",
        });
      }
    });
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      icon={<Download />}
      loading={pending}
      onClick={handleDownload}
      fullWidth
    >
      تحميل
    </Button>
  );
}
