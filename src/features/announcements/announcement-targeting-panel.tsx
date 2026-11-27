"use client";

/**
 * لوحة الجمهور المستهدف للإعلان — المرحلة الرابعة (E).
 *
 * جدول `announcement_targets` بلا حالة ولا أرشفة، لذا له لوحة مخصّصة بإضافة/حذف
 * صريحين عبر `announcement-actions.ts`. السلسلة الأكاديمية (كلية ← قسم/تخصص ←
 * مستوى ← دفعة ← شعبة) مفروضة هنا تجربة استخدام، والتفويض النهائي في إجراءات
 * الخادم وفي RLS (`announcement_target_in_scope`).
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Target, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast";
import { Button, IconButton } from "@/components/ui/button";
import { DataCard } from "@/components/ui/data-card";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/select";
import {
  addAnnouncementTargetAction,
  removeAnnouncementTargetAction,
} from "@/features/announcements/announcement-actions";
import type {
  AcademicAnnouncement,
  AcademicAnnouncementTarget,
} from "@/types/academic";

/** خيارات الأبعاد الأكاديمية مع آبائها، لتصفية القوائم تسلسلياً. */
export interface TargetingOptions {
  colleges: Array<{ id: string; name: string; universityId: string }>;
  departments: Array<{ id: string; name: string; collegeId: string }>;
  majors: Array<{ id: string; name: string; collegeId: string }>;
  levels: Array<{ id: string; name: string; majorId: string }>;
  cohorts: Array<{ id: string; name: string; levelId: string }>;
  sections: Array<{ id: string; code: string; cohortId: string }>;
}

export interface AnnouncementTargetingPanelProps {
  announcement: AcademicAnnouncement;
  targets: AcademicAnnouncementTarget[];
  options: TargetingOptions;
  canManage: boolean;
}

function toOptions(items: Array<{ id: string; label: string }>) {
  return items.map((item) => ({ value: item.id, label: item.label }));
}

export function AnnouncementTargetingPanel({
  announcement,
  targets,
  options,
  canManage,
}: AnnouncementTargetingPanelProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [collegeId, setCollegeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [majorId, setMajorId] = useState("");
  const [levelId, setLevelId] = useState("");
  const [cohortId, setCohortId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<AcademicAnnouncementTarget | null>(null);

  const isTargeted = announcement.audienceScope === "targeted";
  const isArchived = announcement.status === "archived";
  const formDisabled = !canManage || !isTargeted || isArchived;

  const collegeOptions = toOptions(
    options.colleges
      .filter((item) => item.universityId === announcement.universityId)
      .map((item) => ({ id: item.id, label: item.name })),
  );
  const departmentOptions = toOptions(
    options.departments
      .filter((item) => item.collegeId === collegeId)
      .map((item) => ({ id: item.id, label: item.name })),
  );
  const majorOptions = toOptions(
    options.majors
      .filter((item) => item.collegeId === collegeId)
      .map((item) => ({ id: item.id, label: item.name })),
  );
  const levelOptions = toOptions(
    options.levels
      .filter((item) => item.majorId === majorId)
      .map((item) => ({ id: item.id, label: item.name })),
  );
  const cohortOptions = toOptions(
    options.cohorts
      .filter((item) => item.levelId === levelId)
      .map((item) => ({ id: item.id, label: item.name })),
  );
  const sectionOptions = toOptions(
    options.sections
      .filter((item) => item.cohortId === cohortId)
      .map((item) => ({ id: item.id, label: item.code })),
  );

  function resetFrom(level: "college" | "major" | "level" | "cohort") {
    if (level === "college") {
      setDepartmentId("");
      setMajorId("");
      setLevelId("");
      setCohortId("");
      setSectionId("");
    } else if (level === "major") {
      setLevelId("");
      setCohortId("");
      setSectionId("");
    } else if (level === "level") {
      setCohortId("");
      setSectionId("");
    } else {
      setSectionId("");
    }
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!collegeId) {
      toast({
        title: "اختر الكلية",
        description: "أضف بُعداً واحداً على الأقل أضيق من الجامعة (الكلية أو أضيق).",
        tone: "danger",
      });
      return;
    }
    setBusy(true);
    try {
      const result = await addAnnouncementTargetAction({
        announcementId: announcement.id,
        collegeId,
        departmentId: departmentId || null,
        majorId: majorId || null,
        levelId: levelId || null,
        cohortId: cohortId || null,
        sectionId: sectionId || null,
      });
      if (result.status === "error") {
        toast({ title: "تعذّرت الإضافة", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تمت الإضافة", description: result.message, tone: "success" });
      setDepartmentId("");
      setMajorId("");
      setLevelId("");
      setCohortId("");
      setSectionId("");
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
      const result = await removeAnnouncementTargetAction({ id: pendingRemove.id });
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
      title="الجمهور المستهدف"
      description={
        isTargeted
          ? "أضف فئة أو أكثر (كلية/قسم/تخصص/مستوى/دفعة/شعبة). لا يظهر الإعلان المنشور إلا لمن تنطبق عليه إحدى الفئات."
          : "هذا إعلان عام لكل الجامعة. غيّر نطاق الجمهور إلى «موجّه» من صفحة الإعلان لإضافة فئات مستهدفة."
      }
      flush
    >
      <div className="flex flex-col">
        {targets.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Target />}
              title="لا يوجد جمهور مستهدف"
              description={
                isTargeted
                  ? "أضف فئة مستهدفة. لا يمكن نشر إعلان موجّه بلا جمهور محدد."
                  : "الاستهداف متاح للإعلانات الموجّهة فقط."
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {targets.map((target) => (
              <li
                key={target.id}
                className="flex items-center justify-between gap-3 px-5 py-3"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">{target.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {target.label.length > 0 ? "فئة مستهدفة" : "بلا أبعاد"}
                  </span>
                </div>
                {canManage && !isArchived && (
                  <IconButton
                    label={`حذف الفئة: ${target.label}`}
                    onClick={() => setPendingRemove(target)}
                    className="text-danger hover:bg-danger-surface"
                  >
                    <Trash2 />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        )}

        {formDisabled ? (
          <p className="border-t border-border px-5 py-4 text-xs text-muted-foreground">
            {!canManage
              ? "لا تملك صلاحية إدارة جمهور هذا الإعلان."
              : isArchived
                ? "لا يمكن تعديل جمهور إعلان مؤرشف."
                : "غيّر نطاق الجمهور إلى «موجّه» لإضافة فئات مستهدفة."}
          </p>
        ) : (
          <form
            onSubmit={handleAdd}
            className="grid gap-3 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-3 lg:items-end"
          >
            <FormField label="الكلية" required>
              <Select
                name="collegeId"
                options={collegeOptions}
                value={collegeId}
                placeholder="اختر الكلية…"
                onChange={(event) => {
                  setCollegeId(event.target.value);
                  resetFrom("college");
                }}
              />
            </FormField>
            <FormField label="القسم (اختياري)">
              <Select
                name="departmentId"
                options={departmentOptions}
                value={departmentId}
                placeholder="كل الأقسام"
                disabled={!collegeId}
                onChange={(event) => setDepartmentId(event.target.value)}
              />
            </FormField>
            <FormField label="التخصص (اختياري)">
              <Select
                name="majorId"
                options={majorOptions}
                value={majorId}
                placeholder="كل التخصصات"
                disabled={!collegeId}
                onChange={(event) => {
                  setMajorId(event.target.value);
                  resetFrom("major");
                }}
              />
            </FormField>
            <FormField label="المستوى (اختياري)" hint="يتطلب تحديد التخصص.">
              <Select
                name="levelId"
                options={levelOptions}
                value={levelId}
                placeholder="كل المستويات"
                disabled={!majorId}
                onChange={(event) => {
                  setLevelId(event.target.value);
                  resetFrom("level");
                }}
              />
            </FormField>
            <FormField label="الدفعة (اختياري)" hint="يتطلب تحديد المستوى.">
              <Select
                name="cohortId"
                options={cohortOptions}
                value={cohortId}
                placeholder="كل الدفعات"
                disabled={!levelId}
                onChange={(event) => {
                  setCohortId(event.target.value);
                  resetFrom("cohort");
                }}
              />
            </FormField>
            <FormField label="الشعبة (اختياري)" hint="يتطلب تحديد الدفعة.">
              <Select
                name="sectionId"
                options={sectionOptions}
                value={sectionId}
                placeholder="كل الشعب"
                disabled={!cohortId}
                onChange={(event) => setSectionId(event.target.value)}
              />
            </FormField>
            <div className="lg:col-span-3">
              <Button type="submit" variant="accent" icon={<Plus />} loading={busy}>
                إضافة فئة مستهدفة
              </Button>
            </div>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        onConfirm={confirmRemove}
        tone="danger"
        busy={busy}
        title="حذف الفئة المستهدفة"
        description={
          pendingRemove
            ? `سيُحذف استهداف «${pendingRemove.label}» نهائياً. لا يمكن التراجع.`
            : "سيُحذف الاستهداف نهائياً."
        }
        confirmLabel="حذف"
      />
    </DataCard>
  );
}
