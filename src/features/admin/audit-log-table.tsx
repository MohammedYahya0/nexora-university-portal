/**
 * جدول سجل العمليات المضغوط (لوحة الإدارة) — المرحلة الثالثة (المهمة G).
 *
 * عرض للقراءة فقط لأحدث العمليات الحقيقية من `audit_logs`. الجدول الكامل مع
 * البحث/التصفية/التقسيم في `/admin/audit-logs`.
 */

import { StatusBadge } from "@/components/ui/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { auditActionLabel, auditActionTone, auditEntityLabel } from "@/lib/audit-labels";
import { formatDate, formatTime } from "@/lib/format";
import type { AuditLogView } from "@/types/audit";

export interface AuditLogTableProps {
  entries: AuditLogView[];
}

export function AuditLogTable({ entries }: AuditLogTableProps) {
  const columns: Column<AuditLogView>[] = [
    {
      key: "actor",
      header: "المنفّذ",
      primary: true,
      cell: (row) => (
        <span className="text-sm font-semibold text-foreground">{row.actorName ?? "—"}</span>
      ),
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
        <span className="text-xs text-muted-foreground">{auditEntityLabel(row.entityType)}</span>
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
  ];

  return (
    <DataTable
      caption="أحدث العمليات الإدارية"
      columns={columns}
      rows={entries}
      getRowKey={(row) => row.id}
    />
  );
}
