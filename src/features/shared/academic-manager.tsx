"use client";

/**
 * مدير بيانات أكاديمي عام متصل بقاعدة البيانات — المرحلة الثالثة.
 *
 * يستبدل المدير التجريبي في الذاكرة (`crud-manager.tsx`) للصفحات الأكاديمية.
 * يوفّر: البحث، التصفية بالحالة، تصفية إضافية، الترتيب، التقسيم إلى صفحات،
 * الإضافة والتعديل، الأرشفة (بدل الحذف)، وعرض التفاصيل.
 *
 * ⚠️ هذا مكوّن عميل: الإخفاء/الإظهار حسب الصلاحيات تجربة استخدام فقط،
 * والتفويض النهائي يُفرض في إجراءات الخادم وفي RLS بقاعدة البيانات.
 */

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Eye,
  Pencil,
  Plus,
} from "lucide-react";
import type { ReactElement, ReactNode } from "react";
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
  archiveAcademicRecordAction,
  createAcademicRecordAction,
  updateAcademicRecordAction,
} from "@/features/admin/academic-actions";
import type { CrudFieldSpec } from "@/features/shared/crud-types";
import type { AcademicEntity } from "@/types/academic";
import type { SelectOption } from "@/types";

const PAGE_SIZE = 10;

/** تصفية إضافية (مثل: حسب الجامعة أو الكلية). */
export interface AcademicFilter<T> {
  key: string;
  label: string;
  options: SelectOption[];
  match: (row: T, value: string) => boolean;
}

/** خيار ترتيب. */
export interface AcademicSort<T> {
  value: string;
  label: string;
  compare: (a: T, b: T) => number;
}

/** حقل في نافذة التفاصيل. */
export interface AcademicDetail {
  label: string;
  value: ReactNode;
}

export interface AcademicManagerProps<T extends { id: string }> {
  entity: AcademicEntity;
  /** الصفوف القادمة من الخادم (نماذج عرض جاهزة). */
  rows: T[];
  columns: Column<T>[];
  fields: CrudFieldSpec[];
  /**
   * نسخة تفاعلية من الحقول تعتمد على القيم الحالية (مثل تصفية قائمة
   * الأقسام حسب الكلية المختارة). عند تمريرها تُستخدم بدل `fields`.
   */
  fieldsForValues?: (values: Record<string, string>) => CrudFieldSpec[];
  /** مفاتيح الحقول الأب التي تُعطَّل عند التعديل (لا تُنقل من العميل). */
  parentKeys?: string[];
  caption: string;
  entityName: string;
  addLabel: string;
  searchText: (row: T) => string;
  statusOf: (row: T) => string;
  toValues: (row: T) => Record<string, string>;
  emptyValues: Record<string, string>;
  emptyTitle: string;
  emptyDescription: string;
  statusOptions: SelectOption[];
  canCreate: boolean;
  canUpdate: boolean;
  canArchive: boolean;
  filters?: AcademicFilter<T>[];
  sortOptions: AcademicSort<T>[];
  detailFields: (row: T) => AcademicDetail[];
  notice?: ReactNode;
  /**
   * إجراءات إضافية خاصة بالصف تُعرض **أولاً** في خلية الإجراءات (مثل زر
   * «نشر» الإعلان). تُترك غير مُعرَّفة للكيانات التي لا تحتاج إجراءات خاصة.
   */
  rowActions?: (row: T) => ReactNode;
  /**
   * محتوى إضافي يُلحق **أسفل** حقول التفاصيل في نافذة التفاصيل (مثل نص
   * الإعلان الكامل وملخّص الجمهور). يُترك غير مُعرَّف افتراضياً.
   */
  detailExtra?: (row: T) => ReactNode;
}

export function AcademicManager<T extends { id: string }>({
  entity,
  rows,
  columns,
  fields,
  fieldsForValues,
  parentKeys = [],
  caption,
  entityName,
  addLabel,
  searchText,
  statusOf,
  toValues,
  emptyValues,
  emptyTitle,
  emptyDescription,
  statusOptions,
  canCreate,
  canUpdate,
  canArchive,
  filters,
  sortOptions,
  detailFields,
  notice,
  rowActions,
  detailExtra,
}: AcademicManagerProps<T>) {
  const router = useRouter();
  const { toast } = useToast();
  const formId = useId();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState(sortOptions[0]?.value ?? "");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [values, setValues] = useState<Record<string, string>>(emptyValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pendingArchive, setPendingArchive] = useState<T | null>(null);
  const [detailsRow, setDetailsRow] = useState<T | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim();
    return rows.filter((row) => {
      if (normalized.length > 0 && !searchText(row).includes(normalized)) return false;
      if (statusFilter.length > 0 && statusOf(row) !== statusFilter) return false;
      for (const filter of filters ?? []) {
        const value = filterValues[filter.key] ?? "";
        if (value.length > 0 && !filter.match(row, value)) return false;
      }
      return true;
    });
  }, [rows, query, statusFilter, filterValues, filters, searchText, statusOf]);

  const sorted = useMemo(() => {
    const option = sortOptions.find((item) => item.value === sortKey);
    if (!option) return filtered;
    const copy = [...filtered];
    copy.sort(option.compare);
    if (sortDir === "desc") copy.reverse();
    return copy;
  }, [filtered, sortKey, sortDir, sortOptions]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeFields = useMemo(
    () => (fieldsForValues ? fieldsForValues(values) : fields),
    [fieldsForValues, fields, values],
  );

  function openCreate() {
    setEditing(null);
    setValues(emptyValues);
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(row: T) {
    setEditing(row);
    setValues(toValues(row));
    setErrors({});
    setFormOpen(true);
  }

  function updateValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  function setFilterValue(key: string, value: string) {
    setFilterValues((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const next: Record<string, string> = {};
    for (const field of activeFields) {
      if (field.required && (values[field.key] ?? "").trim().length === 0) {
        next[field.key] = "هذا الحقل مطلوب.";
      }
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const result = editing
        ? await updateAcademicRecordAction({ entity, id: editing.id, values })
        : await createAcademicRecordAction({ entity, values });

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

  async function confirmArchive() {
    if (!pendingArchive) return;
    setBusy(true);
    try {
      const result = await archiveAcademicRecordAction({
        entity,
        id: pendingArchive.id,
      });
      if (result.status === "error") {
        toast({ title: "تعذّرت الأرشفة", description: result.message, tone: "danger" });
        return;
      }
      toast({ title: "تمت الأرشفة", description: result.message, tone: "success" });
      setPendingArchive(null);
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

  const tableColumns: Column<T>[] = [
    ...columns,
    {
      key: "__actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          {rowActions?.(row)}
          <IconButton label={`تفاصيل ${entityName}`} onClick={() => setDetailsRow(row)}>
            <Eye />
          </IconButton>
          {canUpdate && (
            <IconButton label={`تعديل ${entityName}`} onClick={() => openEdit(row)}>
              <Pencil />
            </IconButton>
          )}
          {canArchive && statusOf(row) !== "archived" && (
            <IconButton
              label={`أرشفة ${entityName}`}
              onClick={() => setPendingArchive(row)}
              className="text-danger hover:bg-danger-surface"
            >
              <Archive />
            </IconButton>
          )}
        </div>
      ),
    },
  ];

  function renderControl(field: CrudFieldSpec, disabled: boolean): ReactElement {
    const value = values[field.key] ?? "";
    const invalid = Boolean(errors[field.key]);

    if (field.type === "textarea") {
      return (
        <Textarea
          name={field.key}
          rows={3}
          disabled={disabled}
          invalid={invalid}
          placeholder={field.placeholder}
          value={value}
          onChange={(event) => updateValue(field.key, event.target.value)}
        />
      );
    }

    if (field.type === "select") {
      return (
        <Select
          name={field.key}
          disabled={disabled}
          invalid={invalid}
          placeholder={field.placeholder ?? "اختر…"}
          options={field.options ?? []}
          value={value}
          onChange={(event) => updateValue(field.key, event.target.value)}
        />
      );
    }

    return (
      <Input
        name={field.key}
        type={field.type ?? "text"}
        ltr={field.ltr}
        disabled={disabled}
        invalid={invalid}
        placeholder={field.placeholder}
        value={value}
        onChange={(event) => updateValue(field.key, event.target.value)}
      />
    );
  }

  const hasResults = sorted.length > 0;

  return (
    <div className="flex flex-col gap-5">
      {notice}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-2xl">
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
              placeholder={`ابحث في ${caption}…`}
              aria-label={`ابحث في ${caption}`}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-status`} className="text-xs text-muted-foreground">
              الحالة
            </label>
            <Select
              id={`${formId}-status`}
              placeholder="كل الحالات"
              options={statusOptions}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          {(filters ?? []).map((filter) => (
            <div key={filter.key} className="flex flex-col gap-1">
              <label
                htmlFor={`${formId}-${filter.key}`}
                className="text-xs text-muted-foreground"
              >
                {filter.label}
              </label>
              <Select
                id={`${formId}-${filter.key}`}
                placeholder="الكل"
                options={filter.options}
                value={filterValues[filter.key] ?? ""}
                onChange={(event) => setFilterValue(filter.key, event.target.value)}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-sort`} className="text-xs text-muted-foreground">
              ترتيب حسب
            </label>
            <div className="flex items-center gap-2">
              <Select
                id={`${formId}-sort`}
                options={sortOptions.map((option) => ({
                  value: option.value,
                  label: option.label,
                }))}
                value={sortKey}
                onChange={(event) => setSortKey(event.target.value)}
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
              {addLabel}
            </Button>
          )}
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد السجلات: {sorted.length} من {rows.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption={caption}
          columns={tableColumns}
          rows={pageRows}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              title={hasResults || rows.length > 0 ? "لا نتائج مطابقة" : emptyTitle}
              description={
                rows.length > 0
                  ? "جرّب مسح عوامل البحث أو التصفية لعرض جميع السجلات."
                  : emptyDescription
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
        title={editing ? `تعديل ${entityName}` : `إضافة ${entityName}`}
        description="تُحفظ التغييرات مباشرة في قاعدة البيانات، وتخضع لصلاحياتك ونطاقك."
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
          {activeFields.map((field) => {
            const disabled = Boolean(field.disabled) || (editing !== null && parentKeys.includes(field.key));
            return (
              <FormField
                key={field.key}
                label={field.label}
                error={errors[field.key]}
                hint={
                  disabled && editing !== null
                    ? "لا يمكن تغيير العنصر الأب بعد الإنشاء (يُحفظ من السجل الحالي)."
                    : field.hint
                }
                required={field.required && !disabled}
                className={field.fullWidth ? "sm:col-span-2" : undefined}
              >
                {renderControl(field, disabled) as ReactElement<Record<string, unknown>>}
              </FormField>
            );
          })}
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingArchive !== null}
        onClose={() => setPendingArchive(null)}
        onConfirm={confirmArchive}
        tone="danger"
        busy={busy}
        title={`أرشفة ${entityName}`}
        description="الأرشفة تغيّر حالة السجل إلى «مؤرشف» وتُبقيه في قاعدة البيانات (لا حذف نهائي). هل تريد المتابعة؟"
        confirmLabel="أرشفة"
      />

      <Modal
        open={detailsRow !== null}
        onClose={() => setDetailsRow(null)}
        title={`تفاصيل ${entityName}`}
        size="md"
        footer={
          <Button variant="outline" onClick={() => setDetailsRow(null)}>
            إغلاق
          </Button>
        }
      >
        {detailsRow && (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              {detailFields(detailsRow).map((detail) => (
                <div key={detail.label} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{detail.label}</dt>
                  <dd className="text-sm font-medium text-foreground">{detail.value}</dd>
                </div>
              ))}
            </dl>
            {detailExtra?.(detailsRow)}
          </>
        )}
      </Modal>
    </div>
  );
}
