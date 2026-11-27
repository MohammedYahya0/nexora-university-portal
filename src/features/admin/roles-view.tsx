"use client";

/**
 * عرض الأدوار والصلاحيات المتصل بقاعدة البيانات — المرحلة الثالثة (المهمة E).
 *
 * كتالوج حقيقي للقراءة فقط: الأدوار، الصلاحيات، مصفوفة (role_permissions)،
 * وإسنادات الأدوار (لمدير النظام). تعديل المصفوفة (roles.manage) مُؤجَّل بقرار
 * من المالك — انظر `docs/phase-3/06-delegates-rbac.md`.
 */

import { CircleCheckBig, Minus, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { formatDate } from "@/lib/format";
import { PERMISSION_LABELS_AR, type PermissionKey } from "@/lib/permissions";
import type {
  DelegateAssignmentStatus,
  PermissionCatalogEntry,
  RoleAssignmentView,
  RolesCatalog,
} from "@/types/delegates";

const ASSIGNMENT_STATUS_LABEL: Record<DelegateAssignmentStatus, string> = {
  active: "سارٍ",
  ended: "منتهٍ",
  revoked: "ملغى",
  archived: "مؤرشف",
};
const ASSIGNMENT_STATUS_TONE: Record<DelegateAssignmentStatus, StatusTone> = {
  active: "success",
  ended: "neutral",
  revoked: "danger",
  archived: "info",
};

function permissionLabel(key: string): string {
  return PERMISSION_LABELS_AR[key as PermissionKey] ?? key;
}

export interface RolesViewProps {
  catalog: RolesCatalog;
}

export function RolesView({ catalog }: RolesViewProps) {
  const { roles, permissions, assignments, canViewAssignments } = catalog;

  const matrixColumns: Column<PermissionCatalogEntry>[] = [
    {
      key: "label",
      header: "الصلاحية",
      primary: true,
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-foreground">{permissionLabel(row.key)}</span>
          <span className="dir-ltr text-[11px] text-muted-foreground">{row.key}</span>
        </div>
      ),
    },
    ...roles.map((role) => ({
      key: role.id,
      header: role.name,
      align: "center" as const,
      cell: (row: PermissionCatalogEntry) =>
        role.permissionKeys.includes(row.key) ? (
          <span className="inline-flex items-center gap-1 text-success">
            <CircleCheckBig className="size-4" aria-hidden="true" />
            <span className="sr-only">ممنوحة</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Minus className="size-4" aria-hidden="true" />
            <span className="sr-only">غير ممنوحة</span>
          </span>
        ),
    })),
  ];

  const assignmentColumns: Column<RoleAssignmentView>[] = [
    {
      key: "person",
      header: "الحساب",
      primary: true,
      cell: (row) => <span className="text-sm font-semibold text-foreground">{row.personName}</span>,
    },
    {
      key: "role",
      header: "الدور",
      cell: (row) => (
        <StatusBadge tone="info" icon={<ShieldCheck aria-hidden="true" />}>
          {row.roleName}
        </StatusBadge>
      ),
    },
    {
      key: "scope",
      header: "النطاق",
      cell: (row) => <span className="text-xs text-muted-foreground">{row.scopeLabel}</span>,
    },
    {
      key: "status",
      header: "الحالة",
      cell: (row) => (
        <StatusBadge tone={ASSIGNMENT_STATUS_TONE[row.status]}>
          {ASSIGNMENT_STATUS_LABEL[row.status]}
        </StatusBadge>
      ),
    },
    {
      key: "dates",
      header: "المدة",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">
          {row.startDate ? formatDate(row.startDate) : "—"}
          {row.endDate ? ` — ${formatDate(row.endDate)}` : " — مستمر"}
        </span>
      ),
      hiddenOnMobile: true,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="roles-list" className="flex flex-col gap-3">
        <h2 id="roles-list" className="text-lg font-bold text-foreground">
          الأدوار المعرّفة ({roles.length})
        </h2>

        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => (
            <li key={role.id}>
              <Card className="flex h-full flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle>{role.name}</CardTitle>
                    {role.isSystem && (
                      <StatusBadge tone="info" icon={<ShieldCheck aria-hidden="true" />}>
                        نظامي
                      </StatusBadge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {role.description || "—"}
                  </p>

                  <div className="flex flex-col gap-1.5">
                    <p className="text-xs font-semibold text-foreground">
                      الصلاحيات ({role.permissionKeys.length})
                    </p>
                    {role.permissionKeys.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        لا يملك هذا الدور صلاحيات إدارية.
                      </p>
                    ) : (
                      <ul className="flex flex-wrap gap-1.5">
                        {role.permissionKeys.map((key) => (
                          <li key={key}>
                            <StatusBadge tone="neutral" withIcon={false}>
                              {permissionLabel(key)}
                            </StatusBadge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="permissions-matrix" className="flex flex-col gap-3">
        <h2 id="permissions-matrix" className="text-lg font-bold text-foreground">
          مصفوفة الصلاحيات ({permissions.length} صلاحية)
        </h2>
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-card">
          <DataTable
            caption="مصفوفة الصلاحيات بين الأدوار"
            columns={matrixColumns}
            rows={permissions}
            getRowKey={(row) => row.key}
          />
        </div>
      </section>

      {canViewAssignments && (
        <section aria-labelledby="role-assignments" className="flex flex-col gap-3">
          <h2 id="role-assignments" className="text-lg font-bold text-foreground">
            إسنادات الأدوار ({assignments.length})
          </h2>
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-card">
            <DataTable
              caption="إسنادات الأدوار الإدارية"
              columns={assignmentColumns}
              rows={assignments}
              getRowKey={(row) => row.id}
            />
          </div>
        </section>
      )}
    </div>
  );
}
