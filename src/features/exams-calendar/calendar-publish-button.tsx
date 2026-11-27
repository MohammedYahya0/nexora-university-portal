"use client";

/**
 * زر نشر حدث تقويم (مسودة → منشور) — المرحلة الرابعة (G).
 *
 * النشر انتقال حالة بصلاحية `calendar.publish`، له إجراء خادم مخصّص
 * (`publishCalendarEventAction`) ويُتحقق منه مجدداً بحارس `calendar_publish_guard`
 * في قاعدة البيانات. الإخفاء حسب الصلاحية تجربة استخدام فقط.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { IconButton } from "@/components/ui/button";
import { publishCalendarEventAction } from "@/features/exams-calendar/exams-calendar-actions";

export function CalendarPublishButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await publishCalendarEventAction({ id });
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
        label={`نشر الحدث «${title}»`}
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
        title="نشر حدث التقويم"
        description={`سيصبح الحدث «${title}» ظاهراً للطلاب ضمن نطاقه المحدد. تأكّد من مراجعة العنوان والموعد والنطاق أولاً.`}
        confirmLabel="نشر"
      />
    </>
  );
}
