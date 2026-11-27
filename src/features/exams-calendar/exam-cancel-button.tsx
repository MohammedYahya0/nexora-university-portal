"use client";

/**
 * زر إلغاء اختبار — المرحلة الرابعة (G).
 *
 * الإلغاء انتقال حالة بصلاحية `exams.manage`، له إجراء خادم مخصّص
 * (`cancelExamAction`) وليس تعديلاً عاماً. الإخفاء حسب الحالة/الصلاحية تجربة
 * استخدام فقط، والتفويض النهائي في إجراء الخادم وفي RLS.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Ban } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { IconButton } from "@/components/ui/button";
import { cancelExamAction } from "@/features/exams-calendar/exams-calendar-actions";

export function ExamCancelButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await cancelExamAction({ id });
      if (result.status === "error") {
        toast({ title: "تعذّر الإلغاء", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم الإلغاء", description: result.message, tone: "success" });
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
        label={`إلغاء الاختبار «${title}»`}
        onClick={() => setOpen(true)}
        className="text-warning hover:bg-warning-surface"
      >
        <Ban />
      </IconButton>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        busy={busy}
        title="إلغاء الاختبار"
        description={`سيُعلَّم الاختبار «${title}» كملغى ويختفي من اختبارات الطالب القادمة. لن يُحذف نهائياً ويمكن الرجوع إليه في السجلات.`}
        confirmLabel="إلغاء الاختبار"
      />
    </>
  );
}
