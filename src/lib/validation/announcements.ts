/**
 * التحقق من مدخلات الإعلانات والاستهداف.
 * مطابق لقيود CHECK/FK في `supabase/migrations/016_announcements.sql`
 * (وقيد `announcement_targets_not_empty_chk` في `018_exams_and_calendar.sql`).
 *
 * كل القيم تصل من النموذج كنصوص، فتُطبَّع هنا إلى الشكل الذي يُرسَل للقاعدة:
 * - نافذة الظهور: حقل التاريخ (YYYY-MM-DD) يُحوَّل إلى حدود يوم UTC
 *   (البداية 00:00:00.000Z، والنهاية 23:59:59.999Z) لأن العمود `timestamptz`.
 * - الاستهداف: كل بُعد اختياري، مع فرض سلسلة الأبعاد (لا بُعد أعمق بلا أبيه).
 */

import {
  fail,
  isBoundedText,
  isIsoDate,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";
import type {
  AcademicAnnouncementAudience,
  AcademicAnnouncementPriority,
} from "@/types/academic";

const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
const AUDIENCES = ["university", "targeted"] as const;

/** يطبّع تاريخ اليوم إلى حدّه الأدنى UTC، أو `null` إن كان فارغاً. */
function startOfDay(value: unknown): string | null {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return `${value.trim()}T00:00:00.000Z`;
}

/** يطبّع تاريخ اليوم إلى حدّه الأعلى UTC، أو `null` إن كان فارغاً. */
function endOfDay(value: unknown): string | null {
  if (typeof value !== "string" || value.trim().length === 0) return null;
  return `${value.trim()}T23:59:59.999Z`;
}

/* ============================ الإعلانات ============================ */

export interface AnnouncementInput {
  universityId: string;
  title: string;
  body: string;
  priority?: string | null;
  audienceScope?: string | null;
  /** تاريخ بصيغة YYYY-MM-DD (من حقل `date`). */
  startsAt?: string | null;
  endsAt?: string | null;
}

export interface NormalizedAnnouncementInput {
  universityId: string;
  title: string;
  body: string;
  priority: AcademicAnnouncementPriority;
  audienceScope: AcademicAnnouncementAudience;
  startsAt: string | null;
  endsAt: string | null;
}

export function validateAnnouncementInput(
  input: AnnouncementInput,
): ValidationResult<NormalizedAnnouncementInput> {
  const errors: FieldErrors<AnnouncementInput> = {};

  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  if (!isBoundedText(input.title, 2, 200)) {
    errors.title = "عنوان الإعلان مطلوب (٢–٢٠٠ حرف).";
  }
  if (!isBoundedText(input.body, 1, 10000)) {
    errors.body = "نص الإعلان مطلوب (حتى ١٠٠٠٠ حرف).";
  }

  const priority = (input.priority ?? "").trim();
  if (priority.length > 0 && !PRIORITIES.includes(priority as (typeof PRIORITIES)[number])) {
    errors.priority = "أولوية غير معروفة.";
  }

  const audience = (input.audienceScope ?? "").trim();
  if (audience.length > 0 && !AUDIENCES.includes(audience as (typeof AUDIENCES)[number])) {
    errors.audienceScope = "نطاق جمهور غير معروف.";
  }

  const startsRaw = input.startsAt ?? "";
  const endsRaw = input.endsAt ?? "";
  if (startsRaw !== "" && !isIsoDate(startsRaw)) {
    errors.startsAt = "تاريخ البداية غير صالح.";
  }
  if (endsRaw !== "" && !isIsoDate(endsRaw)) {
    errors.endsAt = "تاريخ النهاية غير صالح.";
  }

  const startsAt = startOfDay(startsRaw);
  const endsAt = endOfDay(endsRaw);
  if (startsAt !== null && endsAt !== null && endsAt < startsAt) {
    errors.endsAt = "تاريخ النهاية يجب ألا يسبق تاريخ البداية.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return ok({
    universityId: input.universityId,
    title: input.title.trim(),
    body: input.body.trim(),
    priority: priority.length > 0 ? (priority as AcademicAnnouncementPriority) : "normal",
    audienceScope:
      audience.length > 0 ? (audience as AcademicAnnouncementAudience) : "university",
    startsAt,
    endsAt,
  });
}

/* ============================ الاستهداف ============================ */

export interface AnnouncementTargetInput {
  announcementId: string;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
}

export interface NormalizedAnnouncementTargetInput {
  announcementId: string;
  collegeId: string | null;
  departmentId: string | null;
  majorId: string | null;
  levelId: string | null;
  cohortId: string | null;
  sectionId: string | null;
}

const TARGET_DIMS = [
  "collegeId",
  "departmentId",
  "majorId",
  "levelId",
  "cohortId",
  "sectionId",
] as const;

export function validateAnnouncementTargetInput(
  input: AnnouncementTargetInput,
): ValidationResult<NormalizedAnnouncementTargetInput> {
  const errors: FieldErrors<AnnouncementTargetInput> = {};

  if (!isUuid(input.announcementId)) errors.announcementId = "الإعلان مطلوب.";

  const normalized: NormalizedAnnouncementTargetInput = {
    announcementId: input.announcementId,
    collegeId: trimOrNull(input.collegeId),
    departmentId: trimOrNull(input.departmentId),
    majorId: trimOrNull(input.majorId),
    levelId: trimOrNull(input.levelId),
    cohortId: trimOrNull(input.cohortId),
    sectionId: trimOrNull(input.sectionId),
  };

  for (const key of TARGET_DIMS) {
    const value = normalized[key];
    if (value !== null && !isUuid(value)) errors[key] = "معرّف غير صالح.";
  }

  // لا بُعد «جامعة فقط»: يجب تحديد بُعد أضيق من الجامعة (قيد القاعدة).
  const hasNarrower = TARGET_DIMS.some((key) => normalized[key] !== null);
  if (!hasNarrower) {
    errors.collegeId = "اختر بُعداً واحداً على الأقل (الكلية أو أضيق).";
  }

  // سلسلة الأبعاد: لا بُعد أعمق بلا أبيه (قيد القاعدة).
  if (normalized.departmentId !== null && normalized.collegeId === null) {
    errors.departmentId = "القسم يتطلب تحديد الكلية.";
  }
  if (normalized.majorId !== null && normalized.collegeId === null) {
    errors.majorId = "التخصص يتطلب تحديد الكلية.";
  }
  if (normalized.levelId !== null && normalized.majorId === null) {
    errors.levelId = "المستوى يتطلب تحديد التخصص.";
  }
  if (normalized.cohortId !== null && normalized.levelId === null) {
    errors.cohortId = "الدفعة تتطلب تحديد المستوى.";
  }
  if (normalized.sectionId !== null && normalized.cohortId === null) {
    errors.sectionId = "الشعبة تتطلب تحديد الدفعة.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);
  return ok(normalized);
}
