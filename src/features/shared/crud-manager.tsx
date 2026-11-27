"use client";

import { useId, useMemo, useState } from "react";
import { Pencil, Plus, Trash } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/empty-state";
import { Modal } from "@/components/feedback/modal";
import { useToast } from "@/components/feedback/toast";
import { DataTable, type Column } from "@/components/tables/data-table";
import { Button, IconButton } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, SearchInput, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { CrudFieldSpec } from "./crud-types";

export type { CrudFieldSpec } from "./crud-types";

export interface CrudManagerProps<T extends { id: string }> {
  /** الصفوف الابتدائية القادمة من طبقة البيانات التجريبية */
  initialRows: T[];
  /** أعمدة الجدول (يُضاف عمود الإجراءات تلقائياً) */
  columns: Column<T>[];
  /** حقول نموذج الإضافة/التعديل */
  fields: CrudFieldSpec[];
  /** وصف الجدول لقارئات الشاشة */
  caption: string;
  /** اسم الكيان المفرد في الرسائل، مثال: "إعلان" */
  entityName: string;
  /** نص يُستخدم في البحث */
  searchText: (row: T) => string;
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  /** القيم الابتدائية لنموذج الإضافة */
  emptyValues: Record<string, string>;
  /** تحويل صف إلى قيم النموذج */
  toValues: (row: T) => Record<string, string>;
  /** بناء صف من قيم النموذج؛ يُمرَّر الصف الأصلي عند التعديل */
  fromValues: (values: Record<string, string>, existing?: T) => T;
  addLabel: string;
  /** ملاحظة توضيحية أعلى الجدول */
  notice?: ReactNode;
  /** ملاحظة أسفل الجدول */
  footnote?: ReactNode;
}

/**
 * مدير بيانات محلي (CRUD تجريبي).
 *
 * ⚠️ لا يوجد أي حفظ دائم ولا أي اتصال بخادم: الإضافة والتعديل والحذف
 * تُطبَّق على حالة محلية في الذاكرة فقط، ويعود الجدول لحالته الأصلية عند
 * إعادة تحميل الصفحة. هذا مقصود في هذه المرحلة.
 */
export function CrudManager<T extends { id: string }>({
  initialRows,
  columns,
  fields,
  caption,
  entityName,
  searchText,
  searchPlaceholder,
  emptyTitle,
  emptyDescription,
  emptyValues,
  toValues,
  fromValues,
  addLabel,
  notice,
  footnote,
}: CrudManagerProps<T>) {
  const { toast } = useToast();
  const formId = useId();

  const [rows, setRows] = useState<T[]>(initialRows);
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [values, setValues] = useState<Record<string, string>>(emptyValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<T | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim();
    if (normalized.length === 0) return rows;
    return rows.filter((row) => searchText(row).includes(normalized));
  }, [rows, query, searchText]);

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

  function validate(): boolean {
    const next: Record<string, string> = {};

    for (const field of fields) {
      if (field.required && (values[field.key] ?? "").trim().length === 0) {
        next[field.key] = "هذا الحقل مطلوب.";
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate()) return;

    if (editing) {
      const updated = fromValues(values, editing);
      setRows((current) => current.map((row) => (row.id === editing.id ? updated : row)));
      toast({
        title: `تم تحديث ${entityName} محلياً`,
        description: "التغيير معروض في هذه الجلسة فقط ولا يُحفظ في أي قاعدة بيانات.",
        tone: "success",
      });
    } else {
      const created = fromValues(values);
      setRows((current) => [created, ...current]);
      toast({
        title: `تمت إضافة ${entityName} محلياً`,
        description: "الإضافة تجريبية ولا تُرسل إلى أي خادم.",
        tone: "success",
      });
    }

    setFormOpen(false);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    setRows((current) => current.filter((row) => row.id !== pendingDelete.id));
    toast({
      title: `تم حذف ${entityName} محلياً`,
      description: "الحذف تجريبي ولا يؤثر على أي بيانات حقيقية.",
      tone: "success",
    });
    setPendingDelete(null);
  }

  const tableColumns: Column<T>[] = [
    ...columns,
    {
      key: "__actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton label={`تعديل ${entityName}`} onClick={() => openEdit(row)}>
            <Pencil />
          </IconButton>
          <IconButton
            label={`حذف ${entityName}`}
            onClick={() => setPendingDelete(row)}
            className="text-danger hover:bg-danger-surface"
          >
            <Trash />
          </IconButton>
        </div>
      ),
    },
  ];

  function renderControl(field: CrudFieldSpec): ReactElement {
    const value = values[field.key] ?? "";
    const invalid = Boolean(errors[field.key]);

    if (field.type === "textarea") {
      return (
        <Textarea
          name={field.key}
          rows={3}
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
          invalid={invalid}
          placeholder={field.placeholder ?? "اختر…"}
          options={field.options ?? []}
          value={value}
          onChange={(event) => updateValue(field.key, event.target.value)}
        />
      );
    }

    if (field.type === "checkbox-group") {
      const selected = new Set(value.split(",").filter(Boolean));

      return (
        <div className="flex flex-col gap-2">
          {(field.options ?? []).map((option) => (
            <Checkbox
              key={option.value}
              label={option.label}
              checked={selected.has(option.value)}
              onChange={(event) => {
                const next = new Set(selected);
                if (event.target.checked) next.add(option.value);
                else next.delete(option.value);
                updateValue(field.key, [...next].join(","));
              }}
            />
          ))}
        </div>
      );
    }

    return (
      <Input
        name={field.key}
        type={field.type ?? "text"}
        ltr={field.ltr}
        invalid={invalid}
        placeholder={field.placeholder}
        value={value}
        onChange={(event) => updateValue(field.key, event.target.value)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {notice}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <label htmlFor={`${formId}-search`} className="sr-only">
            {searchPlaceholder}
          </label>
          <SearchInput
            id={`${formId}-search`}
            value={query}
            onClear={() => setQuery("")}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </div>

        <Button variant="accent" icon={<Plus />} onClick={openCreate}>
          {addLabel}
        </Button>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد السجلات: {filtered.length} من {rows.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption={caption}
          columns={tableColumns}
          rows={filtered}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              title={query.trim().length > 0 ? "لا نتائج مطابقة" : emptyTitle}
              description={
                query.trim().length > 0
                  ? "جرّب مسح كلمة البحث لعرض جميع السجلات."
                  : emptyDescription
              }
            />
          }
        />
      </div>

      {footnote && <div className="text-xs text-muted-foreground">{footnote}</div>}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `تعديل ${entityName}` : `إضافة ${entityName}`}
        description="نموذج تجريبي: التغييرات محلية في هذه الجلسة فقط ولا تُحفظ."
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" form={formId} variant="accent">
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
          {fields.map((field) => (
            <FormField
              key={field.key}
              label={field.label}
              error={errors[field.key]}
              hint={field.hint}
              required={field.required}
              className={field.fullWidth ? "sm:col-span-2" : undefined}
            >
              {renderControl(field) as ReactElement<Record<string, unknown>>}
            </FormField>
          ))}
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        tone="danger"
        title={`حذف ${entityName}`}
        description="سيتم حذف السجل من العرض المحلي فقط. لا يمكن التراجع عن هذه الخطوة داخل الصفحة."
        confirmLabel="حذف"
      />
    </div>
  );
}
