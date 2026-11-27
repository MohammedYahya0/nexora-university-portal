"use client";

/**
 * مدير الطلاب المتصل بقاعدة البيانات — المرحلة الثالثة (المهمة D).
 *
 * يوفّر: البحث، التصفية بالحالة وحالة الانتساب والتخصص، الترتيب، التقسيم إلى
 * صفحات، الإضافة (بربط حساب موجود بالبريد)، التعديل، وإنهاء الانتساب، مع
 * رابط لصفحة تفاصيل الطالب وسجله الأكاديمي.
 *
 * ⚠️ هذا مكوّن عميل: الإخفاء/الإظهار حسب الصلاحيات تجربة استخدام فقط،
 * والتفويض النهائي يُفرض في إجراءات الخادم وفي RLS بقاعدة البيانات.
 */

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, Pencil, Plus, UserX } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { Modal } from "@/components/feedback/modal";
import { useToast } from "@/components/feedback/toast";
import { Pagination } from "@/components/navigation/pagination";
import { DataTable, type Column } from "@/components/tables/data-table";
import { Button, IconButton } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, SearchInput, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  StatusBadge,
  accountStatusLabel,
  accountStatusTone,
  type StatusTone,
} from "@/components/ui/status-badge";
import {
  createStudentAction,
  endEnrollmentAction,
  updateStudentAction,
} from "@/features/admin/student-actions";
import { formatDate } from "@/lib/format";
import type { SelectOption } from "@/types";
import type {
  EnrollmentClosureStatus,
  StudentEnrollmentStatus,
  StudentFormOptions,
  StudentView,
} from "@/types/students";

const PAGE_SIZE = 10;

/** حالة الحساب الكاملة (تشمل «معطّل» غير المذكورة في الخريطة العامة). */
const ACCOUNT_LABEL: Record<string, string> = {
  ...accountStatusLabel,
  disabled: "معطّل",
};
const ACCOUNT_TONE: Record<string, StatusTone> = {
  ...accountStatusTone,
  disabled: "neutral",
};

const ENROLLMENT_LABEL: Record<StudentEnrollmentStatus, string> = {
  active: "سارٍ",
  ended: "منتهٍ",
  transferred: "منقول",
  graduated: "متخرج",
  withdrawn: "منسحب",
};
const ENROLLMENT_TONE: Record<StudentEnrollmentStatus, StatusTone> = {
  active: "success",
  ended: "neutral",
  transferred: "info",
  graduated: "accent",
  withdrawn: "danger",
};

const CLOSURE_OPTIONS: SelectOption[] = [
  { value: "ended", label: "منتهٍ" },
  { value: "graduated", label: "متخرج" },
  { value: "withdrawn", label: "منسحب" },
];

const ACCOUNT_OPTIONS: SelectOption[] = [
  { value: "active", label: "نشط" },
  { value: "pending", label: "بانتظار التفعيل" },
  { value: "suspended", label: "موقوف" },
  { value: "disabled", label: "معطّل" },
];

const ENROLLMENT_FILTER_OPTIONS: SelectOption[] = [
  { value: "active", label: "سارٍ" },
  { value: "none", label: "بلا انتساب سارٍ" },
  { value: "ended", label: "منتهٍ" },
  { value: "transferred", label: "منقول" },
  { value: "graduated", label: "متخرج" },
  { value: "withdrawn", label: "منسحب" },
];

export interface StudentsManagerProps {
  students: StudentView[];
  options: StudentFormOptions;
  canCreate: boolean;
  canUpdate: boolean;
  canManageEnrollment: boolean;
}

type SortValue = "name" | "number" | "created";

export function StudentsManager({
  students,
  options,
  canCreate,
  canUpdate,
  canManageEnrollment,
}: StudentsManagerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const formId = useId();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [enrollmentFilter, setEnrollmentFilter] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortValue>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentView | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [pendingEnd, setPendingEnd] = useState<StudentView | null>(null);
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

  const filtered = useMemo(() => {
    const normalized = query.trim();
    return students.filter((row) => {
      if (normalized.length > 0) {
        const haystack = [row.fullName, row.studentNumber ?? ""].join(" ");
        if (!haystack.includes(normalized)) return false;
      }
      if (statusFilter.length > 0 && row.status !== statusFilter) return false;
      if (enrollmentFilter.length > 0) {
        const current = row.current?.status ?? "none";
        if (current !== enrollmentFilter) return false;
      }
      if (majorFilter.length > 0 && row.current?.majorId !== majorFilter) return false;
      return true;
    });
  }, [students, query, statusFilter, enrollmentFilter, majorFilter]);

  const sorted = useMemo(() => {
    const compare = (a: StudentView, b: StudentView): number => {
      if (sortKey === "name") return a.fullName.localeCompare(b.fullName, "ar");
      if (sortKey === "number") {
        return (a.studentNumber ?? "").localeCompare(b.studentNumber ?? "", "en");
      }
      return a.createdAt.localeCompare(b.createdAt);
    };
    const copy = [...filtered];
    copy.sort(compare);
    if (sortDir === "desc") copy.reverse();
    return copy;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openCreate() {
    setEditing(null);
    setValues({
      email: "",
      fullName: "",
      studentNumber: "",
      majorId: options.majors[0]?.id ?? "",
      levelId: "",
      cohortId: "",
      sectionId: "",
    });
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(row: StudentView) {
    setEditing(row);
    setValues({
      fullName: row.fullName,
      phone: row.phone ?? "",
      studentNumber: row.studentNumber ?? "",
      status: row.status,
    });
    setErrors({});
    setFormOpen(true);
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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const next: Record<string, string> = {};
    const required = editing
      ? ["fullName"]
      : ["email", "fullName", "majorId", "levelId", "cohortId"];
    for (const key of required) {
      if ((values[key] ?? "").trim().length === 0) next[key] = "هذا الحقل مطلوب.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = editing
        ? await updateStudentAction({
            id: editing.id,
            fullName: values.fullName ?? "",
            phone: values.phone ?? null,
            studentNumber: values.studentNumber ?? null,
            status: values.status ?? "active",
          })
        : await createStudentAction({
            email: values.email ?? "",
            fullName: values.fullName ?? "",
            studentNumber: values.studentNumber ?? null,
            majorId: values.majorId ?? "",
            levelId: values.levelId ?? "",
            cohortId: values.cohortId ?? "",
            sectionId: values.sectionId ?? null,
          });

      if (result.status === "error") {
        if (result.fieldErrors) setErrors(result.fieldErrors);
        toast({ title: "تعذّر الحفظ", description: result.message, tone: "danger" });
        return;
      }

      toast({ title: "تم الحفظ", description: result.message, tone: "success" });
      setFormOpen(false);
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

  async function confirmEnd() {
    if (!pendingEnd) return;
    setBusy(true);
    try {
      const result = await endEnrollmentAction({
        id: pendingEnd.id,
        status: endStatus,
        reason: endReason,
      });
      if (result.status === "error") {
        toast({ title: "تعذّر إنهاء الانتساب", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم إنهاء الانتساب", description: result.message, tone: "success" });
      setPendingEnd(null);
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

  const columns: Column<StudentView>[] = [
    {
      key: "student",
      header: "الطالب",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.fullName}</span>
          <span className="dir-ltr text-xs text-muted-foreground">
            {row.studentNumber ?? "بلا رقم جامعي"}
          </span>
        </div>
      ),
    },
    {
      key: "enrollment",
      header: "الانتساب الحالي",
      cell: (row) =>
        row.current ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-foreground">{row.current.majorName}</span>
            <span className="text-xs text-muted-foreground">
              {row.current.levelName} — {row.current.cohortName}
            </span>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">بلا انتساب سارٍ</span>
        ),
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => (
        <StatusBadge tone={ACCOUNT_TONE[row.status] ?? "neutral"}>
          {ACCOUNT_LABEL[row.status] ?? "غير معروفة"}
        </StatusBadge>
      ),
    },
    {
      key: "enrollmentStatus",
      header: "حالة الانتساب",
      cell: (row) =>
        row.current ? (
          <StatusBadge tone={ENROLLMENT_TONE[row.current.status]}>
            {ENROLLMENT_LABEL[row.current.status]}
          </StatusBadge>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
      hiddenOnMobile: true,
    },
    {
      key: "createdAt",
      header: "أُضيف",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{formatDate(row.createdAt)}</span>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "__actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton label="تفاصيل الطالب" href={`/admin/students/${row.id}`}>
            <Eye />
          </IconButton>
          {canUpdate && (
            <IconButton label="تعديل بيانات الطالب" onClick={() => openEdit(row)}>
              <Pencil />
            </IconButton>
          )}
          {canManageEnrollment && row.current && (
            <IconButton
              label="إنهاء الانتساب"
              onClick={() => {
                setPendingEnd(row);
                setEndStatus("ended");
                setEndReason("");
              }}
              className="text-danger hover:bg-danger-surface"
            >
              <UserX />
            </IconButton>
          )}
        </div>
      ),
    },
  ];

  const hasResults = sorted.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-4 lg:max-w-3xl">
          <div>
            <label htmlFor={`${formId}-search`} className="sr-only">
              بحث
            </label>
            <SearchInput
              id={`${formId}-search`}
              value={query}
              onClear={() => {
                setQuery("");
                setPage(1);
              }}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالاسم أو الرقم الجامعي…"
              aria-label="ابحث في الطلاب"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-status`} className="text-xs text-muted-foreground">
              حالة الحساب
            </label>
            <Select
              id={`${formId}-status`}
              placeholder="كل الحالات"
              options={ACCOUNT_OPTIONS}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-enrollment`} className="text-xs text-muted-foreground">
              حالة الانتساب
            </label>
            <Select
              id={`${formId}-enrollment`}
              placeholder="كل الحالات"
              options={ENROLLMENT_FILTER_OPTIONS}
              value={enrollmentFilter}
              onChange={(event) => {
                setEnrollmentFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-major`} className="text-xs text-muted-foreground">
              التخصص
            </label>
            <Select
              id={`${formId}-major`}
              placeholder="كل التخصصات"
              options={majorOptions}
              value={majorFilter}
              onChange={(event) => {
                setMajorFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-sort`} className="text-xs text-muted-foreground">
              ترتيب حسب
            </label>
            <div className="flex items-center gap-2">
              <Select
                id={`${formId}-sort`}
                options={[
                  { value: "name", label: "الاسم" },
                  { value: "number", label: "الرقم الجامعي" },
                  { value: "created", label: "الأحدث إضافةً" },
                ]}
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value as SortValue)}
              />
              <IconButton
                label={sortDir === "asc" ? "ترتيب تصاعدي" : "ترتيب تنازلي"}
                onClick={() => setSortDir((current) => (current === "asc" ? "desc" : "asc"))}
              >
                {sortDir === "asc" ? <ArrowUp /> : <ArrowDown />}
              </IconButton>
            </div>
          </div>

          {canCreate && (
            <Button variant="accent" icon={<Plus />} onClick={openCreate}>
              إضافة طالب
            </Button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد الطلاب: {sorted.length} من {students.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption="حسابات الطلاب"
          columns={columns}
          rows={pageRows}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              title={hasResults || students.length > 0 ? "لا نتائج مطابقة" : "لا يوجد طلاب"}
              description={
                students.length > 0
                  ? "جرّب مسح عوامل البحث أو التصفية لعرض جميع الطلاب."
                  : "أضف طالباً جديداً بربط حساب موجود وحدّد انتسابه الأكاديمي."
              }
            />
          }
        />
      </div>

      {totalPages > 1 && (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={sorted.length}
          pageSize={PAGE_SIZE}
        />
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "تعديل بيانات الطالب" : "إضافة طالب"}
        description={
          editing
            ? "تُحفظ التغييرات مباشرة في قاعدة البيانات وفق صلاحياتك ونطاقك."
            : "يُربط الطالب بحساب مسجّل مسبقاً عبر بريده؛ لا يُنشأ حساب مصادقة من هنا."
        }
        busy={busy}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>
              إلغاء
            </Button>
            <Button type="submit" form={formId} variant="accent" loading={busy}>
              حفظ
            </Button>
          </>
        }
      >
        <form
          id={formId}
          noValidate
          onSubmit={handleSubmit}
          className="grid gap-4 sm:grid-cols-2"
        >
          {editing ? (
            <>
              <FormField
                label="الاسم الكامل"
                error={errors.fullName}
                required
                className="sm:col-span-2"
              >
                <Input
                  name="fullName"
                  invalid={Boolean(errors.fullName)}
                  value={values.fullName ?? ""}
                  onChange={(event) => updateValue("fullName", event.target.value)}
                />
              </FormField>

              <FormField label="رقم الهاتف" error={errors.phone} hint="اختياري (حتى ٢٠ حرفاً).">
                <Input
                  name="phone"
                  ltr
                  invalid={Boolean(errors.phone)}
                  value={values.phone ?? ""}
                  onChange={(event) => updateValue("phone", event.target.value)}
                />
              </FormField>

              <FormField
                label="الرقم الجامعي"
                error={errors.studentNumber}
                hint="اختياري، وفريد إن وُجد."
              >
                <Input
                  name="studentNumber"
                  ltr
                  invalid={Boolean(errors.studentNumber)}
                  value={values.studentNumber ?? ""}
                  onChange={(event) => updateValue("studentNumber", event.target.value)}
                />
              </FormField>

              <FormField
                label="حالة الحساب"
                error={errors.status}
                required
                className="sm:col-span-2"
              >
                <Select
                  name="status"
                  invalid={Boolean(errors.status)}
                  options={ACCOUNT_OPTIONS}
                  value={values.status ?? "active"}
                  onChange={(event) => updateValue("status", event.target.value)}
                />
              </FormField>
            </>
          ) : (
            <>
              <FormField
                label="البريد الإلكتروني"
                error={errors.email}
                hint="بريد حساب مسجّل مسبقاً؛ يُحلّ على الخادم ولا يُعرض لاحقاً."
                required
                className="sm:col-span-2"
              >
                <Input
                  name="email"
                  type="email"
                  ltr
                  invalid={Boolean(errors.email)}
                  value={values.email ?? ""}
                  onChange={(event) => updateValue("email", event.target.value)}
                />
              </FormField>

              <FormField
                label="الاسم الكامل"
                error={errors.fullName}
                required
                className="sm:col-span-2"
              >
                <Input
                  name="fullName"
                  invalid={Boolean(errors.fullName)}
                  value={values.fullName ?? ""}
                  onChange={(event) => updateValue("fullName", event.target.value)}
                />
              </FormField>

              <FormField
                label="الرقم الجامعي"
                error={errors.studentNumber}
                hint="اختياري، وفريد إن وُجد."
                className="sm:col-span-2"
              >
                <Input
                  name="studentNumber"
                  ltr
                  invalid={Boolean(errors.studentNumber)}
                  value={values.studentNumber ?? ""}
                  onChange={(event) => updateValue("studentNumber", event.target.value)}
                />
              </FormField>

              <FormField
                label="التخصص"
                error={errors.majorId}
                required
                className="sm:col-span-2"
              >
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
            </>
          )}
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingEnd !== null}
        onClose={() => setPendingEnd(null)}
        onConfirm={confirmEnd}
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
