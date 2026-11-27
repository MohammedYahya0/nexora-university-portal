"use client";

/**
 * لوحة إدارة الانتساب الأكاديمي لطالب واحد — المرحلة الثالثة (المهمة D).
 *
 * توفّر:
 * - الترقية/النقل: اختيار تخصص/مستوى/دفعة/شعبة جديدة مع سبب؛ يُغلق الانتساب
 *   السارٍ ويُنشأ جديد داخل معاملة واحدة (`set_student_enrollment`).
 * - إنهاء الانتساب: إغلاق الانتساب السارٍ بحالة نهائية (`end_student_enrollment`).
 *
 * ⚠️ هذا مكوّن عميل: الإخفاء/الإظهار حسب الصلاحيات تجربة استخدام فقط،
 * والتفويض النهائي يُفرض في إجراءات الخادم وفي RLS بقاعدة البيانات.
 */

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, GraduationCap, UserX } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Modal } from "@/components/feedback/modal";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  changeEnrollmentAction,
  endEnrollmentAction,
} from "@/features/admin/student-actions";
import type { SelectOption } from "@/types";
import type {
  EnrollmentClosureStatus,
  StudentEnrollmentView,
  StudentFormOptions,
  StudentView,
} from "@/types/students";

const CLOSURE_OPTIONS: SelectOption[] = [
  { value: "ended", label: "منتهٍ" },
  { value: "graduated", label: "متخرج" },
  { value: "withdrawn", label: "منسحب" },
];

export interface StudentEnrollmentPanelProps {
  student: StudentView;
  options: StudentFormOptions;
  canManageEnrollment: boolean;
}

export function StudentEnrollmentPanel({
  student,
  options,
  canManageEnrollment,
}: StudentEnrollmentPanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const formId = useId();

  const current: StudentEnrollmentView | null = student.current;

  const [changeOpen, setChangeOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [endStatus, setEndStatus] = useState<EnrollmentClosureStatus>("ended");
  const [endReason, setEndReason] = useState("");

  const majorOptions: SelectOption[] = useMemo(
    () =>
      options.majors.map((major) => ({
        value: major.id,
        label: `${major.collegeName} — ${major.name}`,
      })),
    [options.majors],
  );

  const levelOptions: SelectOption[] = useMemo(
    () =>
      options.levels
        .filter((level) => level.majorId === values.majorId)
        .map((level) => ({ value: level.id, label: level.name })),
    [options.levels, values.majorId],
  );

  const cohortOptions: SelectOption[] = useMemo(
    () =>
      options.cohorts
        .filter((cohort) => cohort.levelId === values.levelId)
        .map((cohort) => ({ value: cohort.id, label: cohort.name })),
    [options.cohorts, values.levelId],
  );

  const sectionOptions: SelectOption[] = useMemo(
    () =>
      options.sections
        .filter((section) => section.cohortId === values.cohortId)
        .map((section) => ({ value: section.id, label: section.code })),
    [options.sections, values.cohortId],
  );

  function openChange() {
    setValues({
      majorId: current?.majorId ?? options.majors[0]?.id ?? "",
      levelId: current?.levelId ?? "",
      cohortId: current?.cohortId ?? "",
      sectionId: current?.sectionId ?? "",
      reason: "",
    });
    setErrors({});
    setChangeOpen(true);
  }

  function updateValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  function updateCascade(key: string, value: string) {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key === "majorId") {
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      } else if (key === "levelId") {
        next.cohortId = "";
        next.sectionId = "";
      } else if (key === "cohortId") {
        next.sectionId = "";
      }
      return next;
    });
    setErrors((current) => ({
      ...current,
      [key]: "",
      ...(key === "majorId" ? { levelId: "", cohortId: "", sectionId: "" } : {}),
      ...(key === "levelId" ? { cohortId: "", sectionId: "" } : {}),
      ...(key === "cohortId" ? { sectionId: "" } : {}),
    }));
  }

  async function handleChange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const next: Record<string, string> = {};
    for (const key of ["majorId", "levelId", "cohortId"]) {
      if ((values[key] ?? "").trim().length === 0) next[key] = "هذا الحقل مطلوب.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = await changeEnrollmentAction({
        id: student.id,
        majorId: values.majorId ?? "",
        levelId: values.levelId ?? "",
        cohortId: values.cohortId ?? "",
        sectionId: values.sectionId ?? null,
        reason: values.reason ?? null,
      });
      if (result.status === "error") {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        toast({ title: "تعذّر تحديث الانتساب", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم تحديث الانتساب", description: result.message, tone: "success" });
      setChangeOpen(false);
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

  async function handleEnd() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await endEnrollmentAction({
        id: student.id,
        status: endStatus,
        reason: endReason,
      });
      if (result.status === "error") {
        toast({ title: "تعذّر إنهاء الانتساب", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم إنهاء الانتساب", description: result.message, tone: "success" });
      setEndOpen(false);
      setEndReason("");
      setEndStatus("ended");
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

  if (!canManageEnrollment) {
    return (
      <p className="text-sm text-muted-foreground">
        لا تملك صلاحية إدارة الانتساب الأكاديمي لهذا الطالب.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          icon={current ? <ArrowLeftRight /> : <GraduationCap />}
          onClick={openChange}
        >
          {current ? "ترقية / نقل الطالب" : "إنشاء انتساب جديد"}
        </Button>

        {current && (
          <Button
            variant="danger"
            icon={<UserX />}
            onClick={() => {
              setEndStatus("ended");
              setEndReason("");
              setEndOpen(true);
            }}
          >
            إنهاء الانتساب السارٍ
          </Button>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        الترقية/النقل تُغلق الانتساب السارٍ وتنشئ انتساباً جديداً مع الاحتفاظ بالسجل
        التاريخي. لا يوجد حذف نهائي.
      </p>

      <Modal
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        title={current ? "ترقية / نقل الطالب" : "إنشاء انتساب جديد"}
        description="يُغلق الانتساب السارٍ (إن وُجد) بحالة «منقول»، ويُنشأ انتساب جديد سارٍ."
        busy={busy}
        footer={
          <>
            <Button variant="outline" onClick={() => setChangeOpen(false)} disabled={busy}>
              إلغاء
            </Button>
            <Button type="submit" form={formId} variant="accent" loading={busy}>
              حفظ
            </Button>
          </>
        }
      >
        <form id={formId} noValidate onSubmit={handleChange} className="grid gap-4 sm:grid-cols-2">
          <FormField label="التخصص" error={errors.majorId} required className="sm:col-span-2">
            <Select
              name="majorId"
              placeholder="اختر التخصص…"
              invalid={Boolean(errors.majorId)}
              options={majorOptions}
              value={values.majorId ?? ""}
              onChange={(event) => updateCascade("majorId", event.target.value)}
            />
          </FormField>

          <FormField label="المستوى" error={errors.levelId} required>
            <Select
              name="levelId"
              placeholder="اختر المستوى…"
              invalid={Boolean(errors.levelId)}
              options={levelOptions}
              value={values.levelId ?? ""}
              onChange={(event) => updateCascade("levelId", event.target.value)}
            />
          </FormField>

          <FormField label="الدفعة" error={errors.cohortId} required>
            <Select
              name="cohortId"
              placeholder="اختر الدفعة…"
              invalid={Boolean(errors.cohortId)}
              options={cohortOptions}
              value={values.cohortId ?? ""}
              onChange={(event) => updateCascade("cohortId", event.target.value)}
            />
          </FormField>

          <FormField
            label="الشعبة"
            error={errors.sectionId}
            hint="اختيارية."
            className="sm:col-span-2"
          >
            <Select
              name="sectionId"
              placeholder="بلا شعبة"
              invalid={Boolean(errors.sectionId)}
              options={sectionOptions}
              value={values.sectionId ?? ""}
              onChange={(event) => updateValue("sectionId", event.target.value)}
            />
          </FormField>

          <FormField
            label="السبب"
            error={errors.reason}
            hint="اختياري (حتى ٣٠٠ حرف) — مثل: ترقية للمستوى التالي."
            className="sm:col-span-2"
          >
            <Input
              name="reason"
              invalid={Boolean(errors.reason)}
              value={values.reason ?? ""}
              onChange={(event) => updateValue("reason", event.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={endOpen}
        onClose={() => setEndOpen(false)}
        onConfirm={handleEnd}
        tone="danger"
        busy={busy}
        title="إنهاء الانتساب الأكاديمي"
        description="يُغلق الانتساب السارٍ بحالة نهائية ويُحفظ في السجل التاريخي (لا حذف نهائي)."
        confirmLabel="إنهاء الانتساب"
      >
        <div className="flex flex-col gap-4">
          <FormField label="حالة الإغلاق" required>
            <Select
              options={CLOSURE_OPTIONS}
              value={endStatus}
              onChange={(event) => setEndStatus(event.target.value as EnrollmentClosureStatus)}
            />
          </FormField>
          <FormField label="السبب" hint="اختياري (حتى ٣٠٠ حرف).">
            <Textarea
              rows={2}
              value={endReason}
              onChange={(event) => setEndReason(event.target.value)}
            />
          </FormField>
        </div>
      </ConfirmDialog>
    </div>
  );
}
