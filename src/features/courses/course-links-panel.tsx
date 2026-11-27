"use client";

/**
 * لوحة ربط المقرر بالتخصصات والمستويات — المرحلة الرابعة (C).
 *
 * جدول `course_major_levels` بلا حالة ولا أرشفة، لذا له لوحة مخصّصة بإضافة/حذف
 * صريحين عبر `course-actions.ts`. الإخفاء حسب الصلاحية تجربة استخدام فقط،
 * والتفويض النهائي في إجراءات الخادم وRLS.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast";
import { Button, IconButton } from "@/components/ui/button";
import { DataCard } from "@/components/ui/data-card";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import {
  addCourseLinkAction,
  removeCourseLinkAction,
} from "@/features/courses/course-actions";
import type { ParentOption } from "@/features/shared/academic-options";
import type { AcademicCourseLink } from "@/types/academic";

/** مستوى مبسّط مع تخصصه، لتصفية الخيارات حسب التخصص المختار. */
export interface CourseLevelOption extends ParentOption {
  majorId: string;
}

export interface CourseLinksPanelProps {
  courseId: string;
  links: AcademicCourseLink[];
  majors: ParentOption[];
  levels: CourseLevelOption[];
  canManage: boolean;
}

export function CourseLinksPanel({
  courseId,
  links,
  majors,
  levels,
  canManage,
}: CourseLinksPanelProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [majorId, setMajorId] = useState(majors[0]?.id ?? "");
  const [levelId, setLevelId] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<AcademicCourseLink | null>(null);

  const majorOptions = majors.map((item) => ({ value: item.id, label: item.name }));
  const levelOptions = levels
    .filter((item) => item.majorId === majorId)
    .map((item) => ({ value: item.id, label: item.name }));

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!majorId) {
      toast({ title: "اختر تخصصاً", description: "التخصص مطلوب لإضافة الربط.", tone: "danger" });
      return;
    }
    setBusy(true);
    try {
      const result = await addCourseLinkAction({
        courseId,
        majorId,
        levelId: levelId.length > 0 ? levelId : null,
      });
      if (result.status === "error") {
        toast({ title: "تعذّر الربط", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم الربط", description: result.message, tone: "success" });
      setLevelId("");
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

  async function confirmRemove() {
    if (!pendingRemove) return;
    setBusy(true);
    try {
      const result = await removeCourseLinkAction({ id: pendingRemove.id });
      if (result.status === "error") {
        toast({ title: "تعذّر الحذف", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم الحذف", description: result.message, tone: "success" });
      setPendingRemove(null);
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
    <DataCard
      title="الربط بالتخصصات والمستويات"
      description="اربط المقرر بتخصص (كل مستوياته) أو بمستوى محدد. يحدّد هذا الربط من يرى المقرر من الطلاب."
      flush
    >
      <div className="flex flex-col">
        {links.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Plus />}
              title="لا يوجد ربط بعد"
              description="أضف ربطاً ليظهر المقرر لطلاب التخصص أو المستوى المحدد."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {links.map((link) => (
              <li
                key={link.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium text-foreground">
                    {link.majorName}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {link.levelName ?? "كل مستويات التخصص"}
                  </span>
                </div>
                {canManage && (
                  <IconButton
                    label="حذف الربط"
                    onClick={() => setPendingRemove(link)}
                    className="text-danger hover:bg-danger-surface"
                  >
                    <Trash2 />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        )}

        {canManage && (
          <form
            onSubmit={handleAdd}
            className="grid gap-3 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end"
          >
            <FormField label="التخصص" required>
              <Select
                name="majorId"
                options={majorOptions}
                value={majorId}
                placeholder="اختر التخصص…"
                onChange={(event) => {
                  setMajorId(event.target.value);
                  setLevelId("");
                }}
              />
            </FormField>
            <FormField
              label="المستوى (اختياري)"
              hint="اتركه فارغاً لربط المقرر بكل مستويات التخصص."
            >
              <Select
                name="levelId"
                options={levelOptions}
                value={levelId}
                placeholder="كل المستويات"
                onChange={(event) => setLevelId(event.target.value)}
              />
            </FormField>
            <Button type="submit" variant="accent" icon={<Plus />} loading={busy}>
              إضافة ربط
            </Button>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        onConfirm={confirmRemove}
        tone="danger"
        busy={busy}
        title="حذف الربط"
        description="سيُحذف ربط المقرر بهذا التخصص/المستوى نهائياً (هذا الجدول الوحيد الذي يُحذف منه فعلاً). هل تريد المتابعة؟"
        confirmLabel="حذف"
      />
    </DataCard>
  );
}
