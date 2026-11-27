"use client";

/**
 * مدير سجل التدقيق المتصل بقاعدة البيانات — المرحلة الثالثة (المهمة G).
 *
 * السجل **للقراءة فقط** بطبيعته (append-only، §13): لا إضافة ولا تعديل ولا حذف.
 * يوفّر: البحث، التصفية بنوع الإجراء ونوع الكيان، الترتيب الزمني، التقسيم إلى
 * صفحات، وعرض تفاصيل العملية (القيم القديمة/الجديدة).
 *
 * ⚠️ هذا مكوّن عميل: إخفاء/إظهار العناصر تجربة استخدام فقط، والتفويض النهائي
 * يُفرض في دالة القراءة `read_audit_logs` وفي RLS بقاعدة البيانات.
 */

import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, ScrollText } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { Modal } from "@/components/feedback/modal";
import { Pagination } from "@/components/navigation/pagination";
import { DataTable, type Column } from "@/components/tables/data-table";
import { Button, IconButton } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { auditActionLabel, auditActionTone, auditEntityLabel } from "@/lib/audit-labels";
import { formatDate, formatTime } from "@/lib/format";
import { ROLE_LABELS_AR, isRoleKey } from "@/lib/permissions";
import type { AuditLogView } from "@/types/audit";
import type { SelectOption } from "@/types";

const PAGE_SIZE = 10;

const ROLE_TONE: Record<string, StatusTone> = {
  system_admin: "primary",
  university_admin: "info",
  college_admin: "info",
  delegate: "accent",
  student: "neutral",
};

function actorRoleLabel(roleKey: string | null): string | null {
  if (!roleKey) return null;
  return isRoleKey(roleKey) ? ROLE_LABELS_AR[roleKey] : roleKey;
}

/** يحوّل قيمة JSON إلى نصّ مقروء للعرض. */
function jsonText(value: unknown): string {
  if (value === null || value === undefined) return "—";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export interface AuditLogManagerProps {
  entries: AuditLogView[];
}

type SortDir = "desc" | "asc";

export function AuditLogManager({ entries }: AuditLogManagerProps) {
  const formId = useId();

  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [details, setDetails] = useState<AuditLogView | null>(null);

  const actionOptions: SelectOption[] = useMemo(() => {
    const keys = [...new Set(entries.map((row) => row.action))].sort();
    return keys.map((key) => ({ value: key, label: auditActionLabel(key) }));
  }, [entries]);

  const entityOptions: SelectOption[] = useMemo(() => {
    const keys = [...new Set(entries.map((row) => row.entityType))].sort();
    return keys.map((key) => ({ value: key, label: auditEntityLabel(key) }));
  }, [entries]);

  const filtered = useMemo(() => {
    const normalized = query.trim();
    return entries.filter((row) => {
      if (actionFilter.length > 0 && row.action !== actionFilter) return false;
      if (entityFilter.length > 0 && row.entityType !== entityFilter) return false;
      if (normalized.length > 0) {
        const haystack = [
          row.actorName ?? "",
          actorRoleLabel(row.actorRoleKey) ?? "",
          auditActionLabel(row.action, row.entityType),
          auditEntityLabel(row.entityType),
          row.entityId ?? "",
          row.universityName ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalized.toLowerCase())) return false;
      }
      return true;
    });
  }, [entries, query, actionFilter, entityFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
    if (sortDir === "desc") copy.reverse();
    return copy;
  }, [filtered, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns: Column<AuditLogView>[] = [
    {
      key: "actor",
      header: "المنفّذ",
      primary: true,
      cell: (row) => {
        const role = actorRoleLabel(row.actorRoleKey);
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground">
              {row.actorName ?? "—"}
            </span>
            {role && (
              <StatusBadge tone={ROLE_TONE[row.actorRoleKey ?? ""] ?? "neutral"} withIcon={false}>
                {role}
              </StatusBadge>
            )}
          </div>
        );
      },
    },
    {
      key: "action",
      header: "الإجراء",
      cell: (row) => (
        <StatusBadge tone={auditActionTone(row.action)} withIcon={false}>
          {auditActionLabel(row.action, row.entityType)}
        </StatusBadge>
      ),
    },
    {
      key: "entity",
      header: "الكيان",
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm text-foreground">{auditEntityLabel(row.entityType)}</span>
          <span className="dir-ltr text-[11px] text-muted-foreground">
            {row.entityId ?? "—"}
          </span>
        </div>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "university",
      header: "النطاق",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.universityName ?? "نطاق المنصة"}
        </span>
      ),
      hiddenOnMobile: true,
    },
    {
      key: "occurredAt",
      header: "الوقت",
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-foreground">{formatDate(row.occurredAt)}</span>
          <span className="text-[11px] text-muted-foreground">{formatTime(row.occurredAt)}</span>
        </div>
      ),
    },
    {
      key: "__actions",
      header: "إجراءات",
      align: "end",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton label="تفاصيل العملية" onClick={() => setDetails(row)}>
            <Eye />
          </IconButton>
        </div>
      ),
    },
  ];

  const hasResults = sorted.length > 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <div className="sm:col-span-2">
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
              placeholder="ابحث بالمنفّذ أو الإجراء أو الكيان…"
              aria-label="ابحث في سجل التدقيق"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-action`} className="text-xs text-muted-foreground">
              نوع الإجراء
            </label>
            <Select
              id={`${formId}-action`}
              placeholder="كل الإجراءات"
              options={actionOptions}
              value={actionFilter}
              onChange={(event) => {
                setActionFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor={`${formId}-entity`} className="text-xs text-muted-foreground">
              نوع الكيان
            </label>
            <Select
              id={`${formId}-entity`}
              placeholder="كل الكيانات"
              options={entityOptions}
              value={entityFilter}
              onChange={(event) => {
                setEntityFilter(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor={`${formId}-sort`} className="text-xs text-muted-foreground">
            الترتيب الزمني
          </label>
          <div className="flex items-center gap-2">
            <Select
              id={`${formId}-sort`}
              options={[
                { value: "desc", label: "الأحدث أولاً" },
                { value: "asc", label: "الأقدم أولاً" },
              ]}
              value={sortDir}
              onChange={(event) => setSortDir(event.target.value as SortDir)}
            />
            <IconButton
              label={sortDir === "desc" ? "الأحدث أولاً" : "الأقدم أولاً"}
              onClick={() => setSortDir((current) => (current === "desc" ? "asc" : "desc"))}
            >
              {sortDir === "desc" ? <ArrowDown /> : <ArrowUp />}
            </IconButton>
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        عدد العمليات: {sorted.length} من {entries.length}
      </p>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
        <DataTable
          caption="سجل العمليات الإدارية"
          columns={columns}
          rows={pageRows}
          getRowKey={(row) => row.id}
          emptyState={
            <EmptyState
              icon={<ScrollText />}
              title={hasResults || entries.length > 0 ? "لا نتائج مطابقة" : "لا توجد عمليات مسجّلة"}
              description={
                entries.length > 0
                  ? "جرّب مسح عوامل البحث أو التصفية لعرض كل العمليات."
                  : "ستظهر هنا كل عملية إدارية (إضافة/تعديل/أرشفة/تكليف) فور تنفيذها."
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
        open={details !== null}
        onClose={() => setDetails(null)}
        title="تفاصيل العملية"
        description="سجل ثابت (append-only) — للعرض فقط ولا يمكن تعديله أو حذفه."
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setDetails(null)}>
            إغلاق
          </Button>
        }
      >
        {details && (
          <dl className="grid gap-4 sm:grid-cols-2">
            <DetailField label="المنفّذ" value={details.actorName ?? "—"} />
            <DetailField label="الدور" value={actorRoleLabel(details.actorRoleKey) ?? "—"} />
            <DetailField
              label="الإجراء"
              value={auditActionLabel(details.action, details.entityType)}
            />
            <DetailField label="نوع الكيان" value={auditEntityLabel(details.entityType)} />
            <DetailField label="معرّف الكيان" value={details.entityId ?? "—"} ltr />
            <DetailField label="النطاق" value={details.universityName ?? "نطاق المنصة"} />
            <DetailField
              label="التاريخ"
              value={`${formatDate(details.occurredAt)} — ${formatTime(details.occurredAt)}`}
            />
            <DetailField label="معرّف العملية" value={details.id} ltr />

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <dt className="text-xs font-semibold text-foreground">القيم السابقة</dt>
              <dd>
                <pre className="dir-ltr max-h-48 overflow-auto rounded-[var(--radius-control)] border border-border bg-muted/40 p-3 text-start text-[11px] leading-relaxed text-foreground">
                  {jsonText(details.oldValues)}
                </pre>
              </dd>
            </div>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <dt className="text-xs font-semibold text-foreground">القيم الجديدة</dt>
              <dd>
                <pre className="dir-ltr max-h-48 overflow-auto rounded-[var(--radius-control)] border border-border bg-muted/40 p-3 text-start text-[11px] leading-relaxed text-foreground">
                  {jsonText(details.newValues)}
                </pre>
              </dd>
            </div>
          </dl>
        )}
      </Modal>
    </div>
  );
}

function DetailField({
  label,
  value,
  ltr = false,
}: {
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`text-sm text-foreground ${ltr ? "dir-ltr break-all text-start" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
