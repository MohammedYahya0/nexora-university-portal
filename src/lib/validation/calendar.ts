/**
 * التحقق من مدخلات أحداث التقويم الأكاديمي — المرحلة الرابعة (المرحلة الفرعية G).
 * مطابق لقيود CHECK/FK في `supabase/migrations/018_exams_and_calendar.sql`
 * ولاتجاه النطاق المُصحَّح في `020_scope_container_fix.sql`.
 *
 * حقول التاريخ/الوقت تصل من `datetime-local` بصيغة `YYYY-MM-DDTHH:mm` بلا منطقة
 * زمنية. نُطبّعها إلى UTC صريح (`...Z`) قبل الإرسال، لأن القاعدة تخزّن `timestamptz`.
 */

import {
  fail,
  isBoundedText,
  isUuid,
  ok,
  trimOrNull,
  type FieldErrors,
  type ValidationResult,
} from "./result";

const EVENT_TYPES = [
  "semester_start",
  "semester_end",
  "holiday",
  "exam_period",
  "registration",
  "event",
  "other",
] as const;
const EVENT_STATUSES = ["draft", "published", "archived"] as const;

/** يطبّع لحظة إلى ISO-8601 بصيغة UTC، أو `null` إن كانت غير صالحة. */
function parseInstant(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (raw === "") return null;

  // datetime-local: YYYY-MM-DDTHH:mm أو YYYY-MM-DDTHH:mm:ss
  let candidate = raw;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) candidate = `${raw}:00`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) candidate = `${raw}Z`;

  const parsed = new Date(candidate);
  if (Number.isNaN(parsed.getTime())) return null;

  // رفض التواريخ المستحيلة التي تُطبّعها `Date` تلقائياً (مثل 2026-02-31).
  const datePart = raw.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart) && parsed.toISOString().slice(0, 10) !== datePart) {
    return null;
  }
  return parsed.toISOString();
}

function optionalUuid(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" && isUuid(value) ? value : null;
}

export interface CalendarEventInput {
  universityId: string;
  academicYearId?: string | null;
  semesterId?: string | null;
  collegeId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  title: string;
  description?: string | null;
  eventType?: string | null;
  startsAt: string;
  endsAt?: string | null;
  allDay?: string | boolean | null;
  status?: string | null;
}

export interface NormalizedCalendarEventInput {
  universityId: string;
  academicYearId: string | null;
  semesterId: string | null;
  collegeId: string | null;
  majorId: string | null;
  levelId: string | null;
  cohortId: string | null;
  title: string;
  description: string | null;
  eventType: string;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  status: string;
}

export function validateCalendarEventInput(
  input: CalendarEventInput,
): ValidationResult<NormalizedCalendarEventInput> {
  const errors: FieldErrors<CalendarEventInput> = {};
  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";

  const collegeId = optionalUuid(input.collegeId);
  const majorId = optionalUuid(input.majorId);
  const levelId = optionalUuid(input.levelId);
  const cohortId = optionalUuid(input.cohortId);
  const academicYearId = optionalUuid(input.academicYearId);
  const semesterId = optionalUuid(input.semesterId);

  if (input.collegeId && !collegeId) errors.collegeId = "معرّف الكلية غير صالح.";
  if (input.majorId && !majorId) errors.majorId = "معرّف التخصص غير صالح.";
  if (input.levelId && !levelId) errors.levelId = "معرّف المستوى غير صالح.";
  if (input.cohortId && !cohortId) errors.cohortId = "معرّف الدفعة غير صالح.";
  if (input.academicYearId && !academicYearId) errors.academicYearId = "معرّف السنة غير صالح.";
  if (input.semesterId && !semesterId) errors.semesterId = "معرّف الفصل غير صالح.";

  // سلسلة النطاق (مطابقة لقيد `calendar_events_scope_chain_chk`).
  if (majorId && !collegeId) errors.majorId = "التخصص يتطلب تحديد الكلية.";
  if (levelId && !majorId) errors.levelId = "المستوى يتطلب تحديد التخصص.";
  if (cohortId && !levelId) errors.cohortId = "الدفعة تتطلب تحديد المستوى.";
  if (semesterId && !academicYearId) errors.semesterId = "الفصل يتطلب تحديد السنة الأكاديمية.";

  if (!isBoundedText(input.title, 2, 200)) errors.title = "العنوان يجب أن يكون ٢–٢٠٠ حرف.";
  if (
    input.description != null &&
    typeof input.description === "string" &&
    input.description.trim().length > 5000
  ) {
    errors.description = "الوصف يجب ألا يتجاوز ٥٠٠٠ حرف.";
  }

  const eventType = (input.eventType ?? "").trim() || "event";
  if (!EVENT_TYPES.includes(eventType as (typeof EVENT_TYPES)[number])) {
    errors.eventType = "نوع الحدث غير معروف.";
  }

  const startsAt = parseInstant(input.startsAt);
  if (!startsAt) errors.startsAt = "تاريخ ووقت البداية مطلوبان بصيغة صحيحة.";

  const endsAt = input.endsAt != null && input.endsAt !== "" ? parseInstant(input.endsAt) : null;
  if (input.endsAt != null && input.endsAt !== "" && !endsAt) {
    errors.endsAt = "تاريخ ووقت النهاية غير صالحين.";
  } else if (startsAt && endsAt && endsAt < startsAt) {
    errors.endsAt = "نهاية الحدث يجب ألا تكون قبل بدايته.";
  }

  const status = (input.status ?? "").trim() || "draft";
  if (!EVENT_STATUSES.includes(status as (typeof EVENT_STATUSES)[number])) {
    errors.status = "حالة الحدث غير معروفة.";
  }

  const allDay = input.allDay === true || input.allDay === "true";

  if (Object.keys(errors).length > 0 || !startsAt) return fail(errors);

  return ok({
    universityId: input.universityId,
    academicYearId,
    semesterId,
    collegeId,
    majorId,
    levelId,
    cohortId,
    title: input.title.trim(),
    description: trimOrNull(input.description),
    eventType,
    startsAt,
    endsAt,
    allDay,
    status,
  });
}
