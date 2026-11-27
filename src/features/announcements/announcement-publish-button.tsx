"use client";

/**
 * زر نشر إعلان (مسودة → منشور) — المرحلة الرابعة (E).
 *
 * النشر انتقال حالة بصلاحية `announcements.publish`، لذا له إجراء خادم مخصّص
 * (`publishAnnouncementAction`) وليس تعديلاً عاماً. الإخفاء حسب الصلاحية تجربة
 * استخدام فقط، والتفويض النهائي في إجراء الخادم وفي RLS (حارس النشر).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { IconButton } from "@/components/ui/button";
import { publishAnnouncementAction } from "@/features/announcements/announcement-actions";

export function AnnouncementPublishButton({
  id,
  title,
}: {
  id: string;
  title: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await publishAnnouncementAction({ id });
      if (result.status === "error") {
        toast({ title: "تعذّر النشر", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم النشر", description: result.message, tone: "success" });
      setOpen(false);
      router.refresh();
    } catch {
      toast({
        title: "خطأ غير متوقع",
        description: "تعذّر الاتصال بالخادم. حاول مرة أخرى.",
        tone: "danger",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <IconButton
        label={`نشر الإعلان «${title}»`}
        onClick={() => setOpen(true)}
        className="text-accent"
      >
        <Send />
      </IconButton>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        busy={busy}
        title="نشر الإعلان"
        description={`سيصبح الإعلان «${title}» ظاهراً لجمهوره وفق النافذة الزمنية. تأكّد من مراجعة المحتوى والجمهور أولاً.`}
        confirmLabel="نشر"
      />
    </>
  );
}
