/**
 * بناء تسمية نطاق تكليف المندوب من بيانات حقيقية — المرحلة الرابعة (H).
 *
 * دالة نقية: تأخذ سياق المشاهد ولقطة الهيكل الأكاديمي (المقروءة عبر RLS) وتبني
 * أسماء النطاق من معرّفات التكليف السارية. لا تستخدم أي قيمة من `@/data/mock`.
 * القرار النهائي للوصول يبقى لـRLS في قاعدة البيانات.
 */

import type { AcademicSnapshot } from "@/lib/data/academic";
import {
  mapCohorts,
  mapColleges,
  mapLevels,
  mapMajors,
  mapSections,
  mapUniversities,
} from "@/lib/data/academic";
import { isActiveAssignment, type ViewerContext } from "@/lib/permissions";

export interface DelegateScopeInfo {
  /** تسمية مختصرة تظهر في شريط التنقل. */
  label: string;
  universityName: string;
  collegeName: string | null;
  majorName: string | null;
  levelNames: string[];
  cohortNames: string[];
  /** وصف أطول يظهر في تذييل القائمة ولوحة المندوب. */
  detail: string;
  /** عدد تكليفات المندوب السارية (قد يغطّي أكثر من مستوى). */
  assignmentCount: number;
}

function resolveNames(
  ids: Array<string | null | undefined>,
  namesById: Map<string, string>,
): string[] {
  const values = ids.filter((id): id is string => Boolean(id));
  return [...new Set(values.map((id) => namesById.get(id)).filter((name): name is string => Boolean(name)))];
}

/** يعيد معلومات النطاق، أو `null` إن لم يكن هناك تكليف مندوب سارٍ. */
export function delegateScopeInfo(
  context: ViewerContext | null,
  academic: AcademicSnapshot,
): DelegateScopeInfo | null {
  const assignments = (context?.delegateAssignments ?? []).filter((assignment) =>
    isActiveAssignment(assignment),
  );
  if (assignments.length === 0) return null;

  const universityNames = new Map(mapUniversities(academic).map((row) => [row.id, row.name]));
  const collegeNames = new Map(mapColleges(academic).map((row) => [row.id, row.name]));
  const majorNames = new Map(mapMajors(academic).map((row) => [row.id, row.name]));
  const levelNamesById = new Map(mapLevels(academic).map((row) => [row.id, row.name]));
  const cohortNamesById = new Map(mapCohorts(academic).map((row) => [row.id, row.name]));
  const sectionCodes = new Map(mapSections(academic).map((row) => [row.id, row.code]));

  const universities = resolveNames(assignments.map((a) => a.universityId), universityNames);
  const colleges = resolveNames(assignments.map((a) => a.collegeId), collegeNames);
  const majors = resolveNames(assignments.map((a) => a.majorId), majorNames);
  const levels = resolveNames(assignments.map((a) => a.levelId), levelNamesById);
  const cohorts = resolveNames(assignments.map((a) => a.cohortId), cohortNamesById);
  const sections = resolveNames(assignments.map((a) => a.sectionId), sectionCodes);

  const universityName = universities[0] ?? "—";
  const collegeName = colleges[0] ?? null;
  const majorName = majors[0] ?? null;
  const levelNames = levels;
  const cohortNames = cohorts;

  const label =
    [majorName, levels.join("، "), cohorts.join("، ")]
      .filter((part) => part && part.length > 0)
      .join(" — ") ||
    collegeName ||
    universityName;

  const detailParts = [
    `الجامعة: ${universityName}`,
    collegeName ? `الكلية: ${collegeName}` : null,
    majorName ? `التخصص: ${majorName}` : null,
    levels.length > 0 ? `المستويات: ${levels.join("، ")}` : null,
    cohorts.length > 0 ? `الدفعات: ${cohorts.join("، ")}` : null,
    sections.length > 0 ? `الشعب: ${sections.join("، ")}` : null,
  ].filter((part): part is string => part !== null);

  return {
    label,
    universityName,
    collegeName,
    majorName,
    levelNames,
    cohortNames,
    detail: detailParts.join(" · "),
    assignmentCount: assignments.length,
  };
}
