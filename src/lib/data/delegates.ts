/**
 * طبقة قراءة المندوبين والتكليفات — المرحلة الثالثة (المهمة E).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions).
 * تعتمد على `@/lib/supabase/server` (يقرأ كوكيز الجلسة)، ولا يجوز استيرادها
 * في مكوّن عميل. يمكن استيراد **أنواع** النماذج من `@/types/delegates` بأمان.
 *
 * المبدأ:
 * - RLS في PostgreSQL هو المصدر الموثوق للعزل بين الجامعات والكليات.
 * - تُقرأ الجداول مرة واحدة (`loadDelegatesSnapshot`) ثم تُبنى النماذج في الذاكرة
 *   مع ربط أسماء الآباء (بدل استعلامات متداخلة معقّدة).
 * - لا نُظهر البريد الإلكتروني: التكليف يتم بكتابة البريد ليُحلّ على الخادم فقط.
 */

import type { Database } from "@/types/database";
import type {
  DelegateAssignmentView,
  DelegateFormOptions,
  DelegateOverview,
  DelegateScopeView,
} from "@/types/delegates";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";

type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** لقطة كاملة للجداول اللازمة لبناء نماذج المندوبين (صفوف خام كما تعيدها RLS). */
export interface DelegatesSnapshot {
  assignments: Row<"delegate_assignments">[];
  profiles: Row<"profiles">[];
  universities: Row<"universities">[];
  colleges: Row<"colleges">[];
  departments: Row<"departments">[];
  majors: Row<"majors">[];
  levels: Row<"levels">[];
  cohorts: Row<"cohorts">[];
  sections: Row<"sections">[];
  roles: Row<"roles">[];
  rolePermissions: Row<"role_permissions">[];
  permissions: Row<"permissions">[];
}

/** يقرأ كل الجداول المتاحة للمستخدم وفق RLS. يعيد `null` إن تعذّر إنشاء العميل. */
export async function loadDelegatesSnapshot(
  client?: TypedClient,
): Promise<DelegatesSnapshot | null> {
  const db = client ?? (await getAcademicClient());
  if (!db) return null;

  const [
    assignments,
    profiles,
    universities,
    colleges,
    departments,
    majors,
    levels,
    cohorts,
    sections,
    roles,
    rolePermissions,
    permissions,
  ] = await Promise.all([
    db.from("delegate_assignments").select("*").order("created_at", { ascending: false }),
    db.from("profiles").select("*").order("full_name"),
    db.from("universities").select("*").order("name"),
    db.from("colleges").select("*").order("name"),
    db.from("departments").select("*").order("name"),
    db.from("majors").select("*").order("name"),
    db.from("levels").select("*").order("ordinal"),
    db.from("cohorts").select("*").order("name"),
    db.from("sections").select("*").order("code"),
    db.from("roles").select("*").order("key"),
    db.from("role_permissions").select("*"),
    db.from("permissions").select("*").order("key"),
  ]);

  const failures: Array<[string, string]> = [
    ["delegate_assignments", assignments.error?.message ?? ""],
    ["profiles", profiles.error?.message ?? ""],
    ["universities", universities.error?.message ?? ""],
    ["colleges", colleges.error?.message ?? ""],
    ["departments", departments.error?.message ?? ""],
    ["majors", majors.error?.message ?? ""],
    ["levels", levels.error?.message ?? ""],
    ["cohorts", cohorts.error?.message ?? ""],
    ["sections", sections.error?.message ?? ""],
    ["roles", roles.error?.message ?? ""],
    ["role_permissions", rolePermissions.error?.message ?? ""],
    ["permissions", permissions.error?.message ?? ""],
  ];
  for (const [table, message] of failures) {
    if (message.length > 0) {
      console.error(`[delegates] تعذّر قراءة الجدول ${table}: ${message}`);
    }
  }

  return {
    assignments: assignments.data ?? [],
    profiles: profiles.data ?? [],
    universities: universities.data ?? [],
    colleges: colleges.data ?? [],
    departments: departments.data ?? [],
    majors: majors.data ?? [],
    levels: levels.data ?? [],
    cohorts: cohorts.data ?? [],
    sections: sections.data ?? [],
    roles: roles.data ?? [],
    rolePermissions: rolePermissions.data ?? [],
    permissions: permissions.data ?? [],
  };
}

/* ============================ المخطّطات (Mappers) ============================ */

function buildMaps(snapshot: DelegatesSnapshot) {
  const byId = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  return {
    profileById: byId(snapshot.profiles),
    universityById: byId(snapshot.universities),
    collegeById: byId(snapshot.colleges),
    departmentById: byId(snapshot.departments),
    majorById: byId(snapshot.majors),
    levelById: byId(snapshot.levels),
    cohortById: byId(snapshot.cohorts),
    sectionById: byId(snapshot.sections),
    roleById: byId(snapshot.roles),
  };
}

function toScopeView(
  row: Row<"delegate_assignments">,
  maps: ReturnType<typeof buildMaps>,
): DelegateScopeView {
  const college = row.college_id ? maps.collegeById.get(row.college_id) : undefined;
  const department = row.department_id ? maps.departmentById.get(row.department_id) : undefined;
  const major = row.major_id ? maps.majorById.get(row.major_id) : undefined;
  const level = row.level_id ? maps.levelById.get(row.level_id) : undefined;
  const cohort = row.cohort_id ? maps.cohortById.get(row.cohort_id) : undefined;
  const section = row.section_id ? maps.sectionById.get(row.section_id) : undefined;

  return {
    universityId: row.university_id,
    universityName: maps.universityById.get(row.university_id)?.name ?? "—",
    collegeId: row.college_id,
    collegeName: college?.name ?? null,
    departmentId: row.department_id,
    departmentName: department?.name ?? null,
    majorId: row.major_id,
    majorName: major?.name ?? null,
    levelId: row.level_id,
    levelName: level?.name ?? null,
    cohortId: row.cohort_id,
    cohortName: cohort?.name ?? null,
    sectionId: row.section_id,
    sectionCode: section?.code ?? null,
  };
}

/** يبني نماذج تكليفات المندوبين من اللقطة. */
export function mapDelegates(snapshot: DelegatesSnapshot): DelegateAssignmentView[] {
  const maps = buildMaps(snapshot);

  return snapshot.assignments.map((row) => {
    const profile = maps.profileById.get(row.profile_id);
    const role = maps.roleById.get(row.role_id);
    const assignedBy = row.assigned_by ? maps.profileById.get(row.assigned_by) : undefined;
    const modifiedBy = row.modified_by ? maps.profileById.get(row.modified_by) : undefined;

    return {
      id: row.id,
      profileId: row.profile_id,
      delegateName: profile?.full_name ?? "—",
      delegatePhone: profile?.phone ?? null,
      roleKey: role?.key ?? "delegate",
      roleName: role?.name_ar ?? "مندوب",
      scope: toScopeView(row, maps),
      startDate: row.start_date,
      endDate: row.end_date,
      status: row.status,
      assignedByName: assignedBy?.full_name ?? null,
      modifiedByName: modifiedBy?.full_name ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** يبني خيارات النماذج المترابطة (جامعة→كلية→قسم→تخصص→مستوى→دفعة→شعبة). */
export function mapDelegateFormOptions(snapshot: DelegatesSnapshot): DelegateFormOptions {
  const delegateRole = snapshot.roles.find((role) => role.key === "delegate");
  const permissionKeyById = new Map(snapshot.permissions.map((p) => [p.id, p.key]));
  const delegatePermissionKeys = delegateRole
    ? snapshot.rolePermissions
        .filter((rp) => rp.role_id === delegateRole.id)
        .map((rp) => permissionKeyById.get(rp.permission_id) ?? "")
        .filter((key) => key.length > 0)
    : [];

  return {
    universities: snapshot.universities.map((u) => ({ id: u.id, name: u.name })),
    colleges: snapshot.colleges.map((c) => ({
      id: c.id,
      name: c.name,
      universityId: c.university_id,
    })),
    departments: snapshot.departments.map((d) => ({
      id: d.id,
      name: d.name,
      collegeId: d.college_id,
    })),
    majors: snapshot.majors.map((m) => ({ id: m.id, name: m.name, collegeId: m.college_id })),
    levels: snapshot.levels.map((l) => ({ id: l.id, name: l.name, majorId: l.major_id })),
    cohorts: snapshot.cohorts.map((c) => ({ id: c.id, name: c.name, levelId: c.level_id })),
    sections: snapshot.sections.map((s) => ({ id: s.id, code: s.code, cohortId: s.cohort_id })),
    delegatePermissionKeys,
  };
}

/** أعداد المندوبين الفعلية (للوحة الإدارة). */
export function overviewFromDelegates(snapshot: DelegatesSnapshot): DelegateOverview {
  const assignments = snapshot.assignments;
  const distinct = new Set(assignments.map((row) => row.profile_id));
  return {
    total: assignments.length,
    active: assignments.filter((row) => row.status === "active").length,
    ended: assignments.filter((row) => row.status !== "active").length,
    distinctDelegates: distinct.size,
  };
}

/** يعيد تكليفاً واحداً بمعرّفه، أو `null` إن لم يوجد أو كان خارج نطاق RLS. */
export function delegateById(
  snapshot: DelegatesSnapshot,
  id: string,
): DelegateAssignmentView | null {
  return mapDelegates(snapshot).find((item) => item.id === id) ?? null;
}
