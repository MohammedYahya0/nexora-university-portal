/**
 * طبقة قراءة كتالوج الأدوار والصلاحيات — المرحلة الثالثة (المهمة E).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions).
 *
 * المصدر الموثوق للأدوار/الصلاحيات هو قاعدة البيانات: `roles` و`permissions`
 * و`role_permissions` (كتالوج للقراءة فقط، سياسة SELECT صريحة). إسنادات الأدوار
 * تُقرأ وفق RLS (مدير النظام يرى الكل؛ غيره قد لا يرى شيئاً).
 *
 * تعديل المصفوفة (roles.manage) مُؤجَّل بقرار من المالك — انظر `docs/phase-3/06`.
 */

import type { Database } from "@/types/database";
import type {
  PermissionCatalogEntry,
  RoleAssignmentView,
  RoleCatalogEntry,
  RolesCatalog,
} from "@/types/delegates";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة كاملة لبناء كتالوج الأدوار والصلاحيات. */
export interface RolesSnapshot {
  roles: Row<"roles">[];
  permissions: Row<"permissions">[];
  rolePermissions: Row<"role_permissions">[];
  roleAssignments: Row<"role_assignments">[];
  profiles: Row<"profiles">[];
  universities: Row<"universities">[];
  colleges: Row<"colleges">[];
  departments: Row<"departments">[];
  majors: Row<"majors">[];
  levels: Row<"levels">[];
  cohorts: Row<"cohorts">[];
  sections: Row<"sections">[];
}

/** يقرأ جداول الكتالوج والإسنادات المتاحة وفق RLS. */
export async function loadRolesSnapshot(
  client?: TypedClient,
): Promise<RolesSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [
    roles,
    permissions,
    rolePermissions,
    roleAssignments,
    profiles,
    universities,
    colleges,
    departments,
    majors,
    levels,
    cohorts,
    sections,
  ] = await Promise.all([
    db.from("roles").select("*").order("key"),
    db.from("permissions").select("*").order("key"),
    db.from("role_permissions").select("*"),
    db.from("role_assignments").select("*").order("created_at", { ascending: false }),
    db.from("profiles").select("*").order("full_name"),
    db.from("universities").select("*").order("name"),
    db.from("colleges").select("*").order("name"),
    db.from("departments").select("*").order("name"),
    db.from("majors").select("*").order("name"),
    db.from("levels").select("*").order("ordinal"),
    db.from("cohorts").select("*").order("name"),
    db.from("sections").select("*").order("code"),
  ]);

  const failures: Array<[string, string]> = [
    ["roles", roles.error?.message ?? ""],
    ["permissions", permissions.error?.message ?? ""],
    ["role_permissions", rolePermissions.error?.message ?? ""],
    ["role_assignments", roleAssignments.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[roles] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    roles: roles.data ?? [],
    permissions: permissions.data ?? [],
    rolePermissions: rolePermissions.data ?? [],
    roleAssignments: roleAssignments.data ?? [],
    profiles: profiles.data ?? [],
    universities: universities.data ?? [],
    colleges: colleges.data ?? [],
    departments: departments.data ?? [],
    majors: majors.data ?? [],
    levels: levels.data ?? [],
    cohorts: cohorts.data ?? [],
    sections: sections.data ?? [],
  };
}

/** يبني وصفاً نصياً لنطاق إسناد دور (أو «المنصة بالكامل»). */
function scopeLabel(row: Row<"role_assignments">, snapshot: RolesSnapshot): string {
  const parts: string[] = [];
  const uni = row.university_id
    ? snapshot.universities.find((u) => u.id === row.university_id)
    : undefined;
  if (uni) parts.push(uni.name);
  const col = row.college_id ? snapshot.colleges.find((c) => c.id === row.college_id) : undefined;
  if (col) parts.push(col.name);
  const dep = row.department_id
    ? snapshot.departments.find((d) => d.id === row.department_id)
    : undefined;
  if (dep) parts.push(dep.name);
  const maj = row.major_id ? snapshot.majors.find((m) => m.id === row.major_id) : undefined;
  if (maj) parts.push(maj.name);
  const lvl = row.level_id ? snapshot.levels.find((l) => l.id === row.level_id) : undefined;
  if (lvl) parts.push(lvl.name);
  const coh = row.cohort_id ? snapshot.cohorts.find((c) => c.id === row.cohort_id) : undefined;
  if (coh) parts.push(coh.name);
  const sec = row.section_id ? snapshot.sections.find((s) => s.id === row.section_id) : undefined;
  if (sec) parts.push(`شعبة ${sec.code}`);
  return parts.length > 0 ? parts.join(" — ") : "المنصة بالكامل";
}

/** يبني الكتالوج الحقيقي من اللقطة. */
export function mapRolesCatalog(
  snapshot: RolesSnapshot,
  canViewAssignments: boolean,
): RolesCatalog {
  const permissionKeyById = new Map(snapshot.permissions.map((p) => [p.id, p.key]));
  const profileById = new Map(snapshot.profiles.map((p) => [p.id, p]));
  const roleById = new Map(snapshot.roles.map((r) => [r.id, r]));

  const permissionsByRole = new Map<string, string[]>();
  for (const rp of snapshot.rolePermissions) {
    const key = permissionKeyById.get(rp.permission_id);
    if (!key) continue;
    const list = permissionsByRole.get(rp.role_id) ?? [];
    list.push(key);
    permissionsByRole.set(rp.role_id, list);
  }

  const roles: RoleCatalogEntry[] = snapshot.roles.map((role) => ({
    id: role.id,
    key: role.key,
    name: role.name_ar,
    description: role.description ?? "",
    isSystem: role.is_system,
    permissionKeys: (permissionsByRole.get(role.id) ?? []).sort(),
  }));

  const permissions: PermissionCatalogEntry[] = snapshot.permissions.map((p) => ({
    key: p.key,
    description: p.description ?? "",
  }));

  const assignments: RoleAssignmentView[] = snapshot.roleAssignments.map((row) => {
    const role = roleById.get(row.role_id);
    const person = profileById.get(row.profile_id);
    const grantedBy = row.granted_by ? profileById.get(row.granted_by) : undefined;
    return {
      id: row.id,
      profileId: row.profile_id,
      personName: person?.full_name ?? "—",
      roleKey: role?.key ?? "",
      roleName: role?.name_ar ?? "—",
      scopeLabel: scopeLabel(row, snapshot),
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status,
      grantedByName: grantedBy?.full_name ?? null,
    };
  });

  return { roles, permissions, assignments, canViewAssignments };
}
