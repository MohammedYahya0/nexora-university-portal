"use client";

/**
 * مدير المندوبين المتصل بقاعدة البيانات — المرحلة الثالثة (المهمة E).
 *
 * يوفّر: البحث، التصفية بالحالة والكلية، الترتيب، التقسيم إلى صفحات، التعيين
 * (بربط حساب موجود بالبريد)، تعديل النطاق/التواريخ، وإنهاء/إيقاف/أرشفة التكليف
 * (تغيير حالة بلا حذف)، مع عرض التكليفات الحالية والسابقة.
 *
 * ⚠️ مكوّن عميل: الإظهار/الإخفاء حسب الصلاحيات تجربة استخدام فقط، والتفويض
 * النهائي يُفرض في إجراءات الخادم وفي RLS بقاعدة البيانات.
 */

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Ban, Pencil, Plus, ShieldCheck } from "lucide-react";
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
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import {
  assignDelegateAction,
  setDelegateStatusAction,
  updateDelegateAction,
} from "@/features/admin/delegate-actions";
import { formatDate } from "@/lib/format";
import { PERMISSION_LABELS_AR, type PermissionKey } from "@/lib/permissions";
import type { SelectOption } from "@/types";
import type {
  DelegateAssignmentStatus,
  DelegateAssignmentView,
  DelegateClosureStatus,
  DelegateFormOptions,
  DelegateScopeView,
} from "@/types/delegates";

const PAGE_SIZE = 10;

const STATUS_LABEL: Record<DelegateAssignmentStatus, string> = {
  active: "سارٍ",
  ended: "منتهٍ",
  revoked: "ملغى",
  archived: "مؤرشف",
};
const STATUS_TONE: Record<DelegateAssignmentStatus, StatusTone> = {
  active: "success",
  ended: "neutral",
  revoked: "danger",
  archived: "info",
};

const STATUS_FILTER_OPTIONS: SelectOption[] = [
  { value: "active", label: "سارٍ" },
  { value: "ended", label: "منتهٍ" },
  { value: "revoked", label: "ملغى" },
  { value: "archived", label: "مؤرشف" },
];

const CLOSURE_OPTIONS: SelectOption[] = [
  { value: "ended", label: "إنهاء (منتهٍ)" },
  { value: "revoked", label: "إلغاء (ملغى)" },
  { value: "archived", label: "أرشفة" },
];

function scopeText(scope: DelegateScopeView): string {
  const parts = [scope.universityName];
  if (scope.collegeName) parts.push(scope.collegeName);
  if (scope.departmentName) parts.push(scope.departmentName);
  if (scope.majorName) parts.push(scope.majorName);
  if (scope.levelName) parts.push(scope.levelName);
  if (scope.cohortName) parts.push(scope.cohortName);
  if (scope.sectionCode) parts.push(`شعبة ${scope.sectionCode}`);
  return parts.join(" — ");
}

export interface DelegatesManagerProps {
  delegates: DelegateAssignmentView[];
  options: DelegateFormOptions;
  canAssign: boolean;
  canRevoke: boolean;
}

type SortValue = "name" | "start" | "created";

export function DelegatesManager({
  delegates,
  options,
  canAssign,
  canRevoke,
}: DelegatesManagerProps) {
  const router = useRouter();
  const { toast } = useToast();
  const formId = useId();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortValue>("name");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DelegateAssignmentView | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const [pendingStatus, setPendingStatus] = useState<DelegateAssignmentView | null>(null);
  const [closeStatus, setCloseStatus] = useState<DelegateClosureStatus>("ended");
  const [closeReason, setCloseReason] = useState("");

  const permissionLabels = useMemo(
    () =>
      options.delegatePermissionKeys.map(
        (key) => PERMISSION_LABELS_AR[key as PermissionKey] ?? key,
      ),
    [options.delegatePermissionKeys],
  );

  const collegeFilterOptions: SelectOption[] = useMemo(
    () => options.colleges.map((c) => ({ value: c.id, label: c.name })),
    [options.colleges],
  );

  /* ---- القوائم المترابطة داخل النموذج ---- */
  const collegeOptions: SelectOption[] = useMemo(
    () =>
      options.colleges
        .filter((c) => c.universityId === values.universityId)
        .map((c) => ({ value: c.id, label: c.name })),
    [options.colleges, values.universityId],
  );
  const departmentOptions: SelectOption[] = useMemo(
    () =>
      options.departments
        .filter((d) => d.collegeId === values.collegeId)
        .map((d) => ({ value: d.id, label: d.name })),
    [options.departments, values.collegeId],
  );
  const majorOptions: SelectOption[] = useMemo(
    () =>
      options.majors
        .filter((m) => m.collegeId === values.collegeId)
        .map((m) => ({ value: m.id, label: m.name })),
    [options.majors, values.collegeId],
  );
  const levelOptions: SelectOption[] = useMemo(
    () =>
      options.levels
        .filter((l) => l.majorId === values.majorId)
        .map((l) => ({ value: l.id, label: l.name })),
    [options.levels, values.majorId],
  );
  const cohortOptions: SelectOption[] = useMemo(
    () =>
      options.cohorts
        .filter((c) => c.levelId === values.levelId)
        .map((c) => ({ value: c.id, label: c.name })),
    [options.cohorts, values.levelId],
  );
  const sectionOptions: SelectOption[] = useMemo(
    () =>
      options.sections
        .filter((s) => s.cohortId === values.cohortId)
        .map((s) => ({ value: s.id, label: s.code })),
    [options.sections, values.cohortId],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim();
    return delegates.filter((row) => {
      if (normalized.length > 0 && !row.delegateName.includes(normalized)) return false;
      if (statusFilter.length > 0 && row.status !== statusFilter) return false;
      if (collegeFilter.length > 0 && row.scope.collegeId !== collegeFilter) return false;
      return true;
    });
  }, [delegates, query, statusFilter, collegeFilter]);

  const sorted = useMemo(() => {
    const compare = (a: DelegateAssignmentView, b: DelegateAssignmentView): number => {
      if (sortKey === "name") return a.delegateName.localeCompare(b.delegateName, "ar");
      if (sortKey === "start") return a.startDate.localeCompare(b.startDate);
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
      universityId: options.universities[0]?.id ?? "",
      collegeId: "",
      departmentId: "",
      majorId: "",
      levelId: "",
      cohortId: "",
      sectionId: "",
      startDate: "",
      endDate: "",
    });
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(row: DelegateAssignmentView) {
    setEditing(row);
    setValues({
      universityId: row.scope.universityId,
      collegeId: row.scope.collegeId ?? "",
      departmentId: row.scope.departmentId ?? "",
      majorId: row.scope.majorId ?? "",
      levelId: row.scope.levelId ?? "",
      cohortId: row.scope.cohortId ?? "",
      sectionId: row.scope.sectionId ?? "",
      startDate: row.startDate.slice(0, 10),
      endDate: row.endDate ? row.endDate.slice(0, 10) : "",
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
      if (key === "universityId") {
        next.collegeId = "";
        next.departmentId = "";
        next.majorId = "";
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      } else if (key === "collegeId") {
        next.departmentId = "";
        next.majorId = "";
        next.levelId = "";
        next.cohortId = "";
        next.sectionId = "";
      } else if (key === "majorId") {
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
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const next: Record<string, string> = {};
    if (!editing) {
      if ((values.email ?? "").trim().length === 0) next.email = "هذا الحقل مطلوب.";
      if ((values.universityId ?? "").trim().length === 0) next.universityId = "هذا الحقل مطلوب.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const scope = {
        collegeId: values.collegeId || null,
        departmentId: values.departmentId || null,
        majorId: values.majorId || null,
        levelId: values.levelId || null,
        cohortId: values.cohortId || null,
        sectionId: values.sectionId || null,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
      };
      const result = editing
        ? await updateDelegateAction({ assignmentId: editing.id, ...scope })
        : await assignDelegateAction({
            email: values.email ?? "",
            universityId: values.universityId ?? "",
            ...scope,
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

  async function confirmStatus() {
    if (!pendingStatus) return;
    setBusy(true);
    try {
      const result = await setDelegateStatusAction({
        assignmentId: pendingStatus.id,
        status: closeStatus,
        reason: closeReason,
      });
      if (result.status === "error") {
        toast({ title: "تعذّر تغيير الحالة", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تم تغيير الحالة", description: result.message, tone: "success" });
      setPendingStatus(null);
      setCloseReason("");
      setCloseStatus("ended");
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

  const columns: Column<DelegateAssignmentView>[] = [
    {
      key: "delegate",
      header: "المندوب",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{row.delegateName}</span>
          <span className="dir-ltr text-xs text-muted-foreground">
            {row.delegatePhone ?? row.roleName}
          </span>
        </div>
      ),
    },
    {
      key: "scope",
      header: "نطاق التكليف",
      cell: (row) => (
        <span className="text-xs leading-relaxed text-muted-foreground">
          {scopeText(row.scope)}
        </span>
      ),
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => (
        <StatusBadge tone={STATUS_TONE[row.status]}>{STATUS_LABEL[row.status]}</StatusBadge>
      ),
    },
    {
      key: "period",
      header: "المدة",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.startDate)}
          {row.endDate ? ` — ${formatDate(row.endDate)}` : " — مستمر"}
        </span>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "audit",
      header: "التعيين/التعديل",
      cell: (row) => (
        <span className="text-[11px] leading-relaxed text-muted-foreground">
          {row.assignedByName ? `عيّنه: ${row.assignedByName}` : "—"}
          {row.modifiedByName && row.modifiedByName !== row.assignedByName
            ? ` • عدّله: ${row.modifiedByName}`
            : ""}
        </span>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "__actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          {canAssign && row.status === "active" && (
            <IconButton label="تعديل التكليف" onClick={() => openEdit(row)}>
              <Pencil />
            </IconButton>
          )}
          {canRevoke && row.status === "active" && (
            <IconButton
              label="إنهاء/إلغاء التكليف"
              onClick={() => {
                setPendingStatus(row);
                setCloseStatus("ended");
                setCloseReason("");
              }}
              className="text-danger hover:bg-danger-surface"
            >
              <Ban />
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
        <div className="grid w-full gap-3 sm:grid-cols-2 xl:grid-cols-3 lg:max-w-2xl">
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
              placeholder="ابحث باسم المندوب…"
              aria-label="ابحث في المندوبين"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-status`} className="text-xs text-muted-foreground">
              حالة التكليف
            </label>
            <Select
              id={`${formId}-status`}
              placeholder="كل الحالات"
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-college`} className="text-xs text-muted-foreground">
              الكلية
            </label>
            <Select
              id={`${formId}-college`}
              placeholder="كل الكليات"
              options={collegeFilterOptions}
              value={collegeFilter}
              onChange={(event) => {
                setCollegeFilter(event.target.value);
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
                  { value: "start", label: "تاريخ البداية" },
                  { value: "created", label: "الأحدث تعييناً" },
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

          {canAssign && (
            <Button variant="accent" icon={<Plus />} onClick={openCreate}>
              تعيين مندوب
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-control)] border border-border bg-muted/40 p-3">
        <StatusBadge tone="accent" icon={<ShieldCheck aria-hidden="true" />}>
          صلاحيات دور «مندوب»
        </StatusBadge>
        {permissionLabels.length === 0 ? (
          <span className="text-xs text-muted-foreground">لا صلاحيات إدارية لهذا الدور.</span>
        ) : (
          <span className="text-xs text-muted-foreground">{permissionLabels.join(" • ")}</span>
        )}
        <span className="text-[11px] text-muted-foreground">
          الصلاحيات مرتبطة بالدور (لا تُخصَّص لكل تكليف على حدة).
        </span>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد التكليفات: {sorted.length} من {delegates.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption="تكليفات المندوبين"
          columns={columns}
          rows={pageRows}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              title={hasResults || delegates.length > 0 ? "لا نتائج مطابقة" : "لا يوجد مندوبون"}
              description={
                delegates.length > 0
                  ? "جرّب مسح عوامل البحث أو التصفية لعرض جميع التكليفات."
                  : "عيّن مندوباً بربط حساب مسجّل مسبقاً عبر بريده وتحديد نطاق تكليفه."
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
        title={editing ? "تعديل تكليف مندوب" : "تعيين مندوب"}
        description={
          editing
            ? "عدّل نطاق التكليف وتواريخه. الجامعة ثابتة (تغييرها يتطلب تكليفاً جديداً)."
            : "يُربط المندوب بحساب مسجّل مسبقاً عبر بريده؛ لا يُنشأ حساب مصادقة من هنا."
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
            <FormField label="المندوب" className="sm:col-span-2">
              <Input value={editing.delegateName} readOnly disabled />
            </FormField>
          ) : (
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
          )}

          <FormField
            label="الجامعة"
            error={errors.universityId}
            required
            className="sm:col-span-2"
          >
            <Select
              name="universityId"
              placeholder="اختر الجامعة…"
              invalid={Boolean(errors.universityId)}
              options={options.universities.map((u) => ({ value: u.id, label: u.name }))}
              value={values.universityId ?? ""}
              disabled={Boolean(editing)}
              onChange={(event) => updateCascade("universityId", event.target.value)}
            />
          </FormField>

          <FormField label="الكلية" error={errors.collegeId} hint="اختيارية — تكليف على مستوى الجامعة إن تُركت فارغة.">
            <Select
              name="collegeId"
              placeholder="بلا كلية"
              invalid={Boolean(errors.collegeId)}
              options={collegeOptions}
              value={values.collegeId ?? ""}
              onChange={(event) => updateCascade("collegeId", event.target.value)}
            />
          </FormField>

          <FormField label="القسم" error={errors.departmentId} hint="اختياري.">
            <Select
              name="departmentId"
              placeholder="بلا قسم"
              invalid={Boolean(errors.departmentId)}
              options={departmentOptions}
              value={values.departmentId ?? ""}
              onChange={(event) => updateValue("departmentId", event.target.value)}
            />
          </FormField>

          <FormField label="التخصص" error={errors.majorId} hint="اختياري.">
            <Select
              name="majorId"
              placeholder="بلا تخصص"
              invalid={Boolean(errors.majorId)}
              options={majorOptions}
              value={values.majorId ?? ""}
              onChange={(event) => updateCascade("majorId", event.target.value)}
            />
          </FormField>

          <FormField label="المستوى" error={errors.levelId} hint="اختياري.">
            <Select
              name="levelId"
              placeholder="بلا مستوى"
              invalid={Boolean(errors.levelId)}
              options={levelOptions}
              value={values.levelId ?? ""}
              onChange={(event) => updateCascade("levelId", event.target.value)}
            />
          </FormField>

          <FormField label="الدفعة" error={errors.cohortId} hint="اختيارية.">
            <Select
              name="cohortId"
              placeholder="بلا دفعة"
              invalid={Boolean(errors.cohortId)}
              options={cohortOptions}
              value={values.cohortId ?? ""}
              onChange={(event) => updateCascade("cohortId", event.target.value)}
            />
          </FormField>

          <FormField label="الشعبة" error={errors.sectionId} hint="اختيارية.">
            <Select
              name="sectionId"
              placeholder="بلا شعبة"
              invalid={Boolean(errors.sectionId)}
              options={sectionOptions}
              value={values.sectionId ?? ""}
              onChange={(event) => updateValue("sectionId", event.target.value)}
            />
          </FormField>

          <FormField label="تاريخ البداية" error={errors.startDate} hint="اتركه فارغاً لليوم.">
            <Input
              name="startDate"
              type="date"
              ltr
              invalid={Boolean(errors.startDate)}
              value={values.startDate ?? ""}
              onChange={(event) => updateValue("startDate", event.target.value)}
            />
          </FormField>

          <FormField label="تاريخ النهاية" error={errors.endDate} hint="اختياري.">
            <Input
              name="endDate"
              type="date"
              ltr
              invalid={Boolean(errors.endDate)}
              value={values.endDate ?? ""}
              onChange={(event) => updateValue("endDate", event.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingStatus !== null}
        onClose={() => setPendingStatus(null)}
        onConfirm={confirmStatus}
        tone="danger"
        busy={busy}
        title="إنهاء/إلغاء تكليف مندوب"
        description="تغيير حالة التكليف لا يحذفه؛ يبقى في السجل التاريخي (§14.2-15)."
        confirmLabel="تأكيد"
      >
        <div className="flex flex-col gap-4">
          <FormField label="الحالة الجديدة" required>
            <Select
              options={CLOSURE_OPTIONS}
              value={closeStatus}
              onChange={(event) => setCloseStatus(event.target.value as DelegateClosureStatus)}
            />
          </FormField>
          <FormField label="السبب" hint="اختياري (حتى ٣٠٠ حرف).">
            <Textarea
              rows={2}
              value={closeReason}
              onChange={(event) => setCloseReason(event.target.value)}
            />
          </FormField>
        </div>
      </ConfirmDialog>
    </div>
  );
}
