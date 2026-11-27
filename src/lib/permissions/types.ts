/**
 * أنواع سياق المشاهد (Viewer Context) المستخدمة في فحص الصلاحيات على الواجهة.
 *
 * هذا السياق يُبنى من جداول `role_assignments` و`delegate_assignments`
 * بعد قراءتها عبر RLS، ثم تُستخدم الدوال النقية في `check.ts` للتحقق المبكر.
 */

import type { RoleKey } from "./catalog";

/** مرجع نطاق أكاديمي — كل الحقول اختيارية، وتُشكّل سلسلة متصلة عند وجودها. */
export interface ScopeRef {
  universityId?: string | null;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
}

/** تكليف سارٍ (دور أو مندوب) بنطاق ومدة. */
export interface ActiveAssignment extends ScopeRef {
  roleKey: RoleKey;
  status: string;
  startDate?: string | null;
  endDate?: string | null;
}

/** سياق المستخدم الحالي: هويته وكل تكليفاته. */
export interface ViewerContext {
  profileId: string;
  assignments: ActiveAssignment[];
  delegateAssignments: ActiveAssignment[];
}
