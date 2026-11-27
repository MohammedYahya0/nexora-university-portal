/**
 * التحقق من مدخلات الاختبارات — المرحلة الرابعة (المرحلة الفرعية G).
 * مطابق لقيود CHECK/FK في `supabase/migrations/018_exams_and_calendar.sql`.
 *
 * كل القيم تصل من النموذج كنصوص، فتُطبَّع هنا إلى الشكل الذي يُرسَل للقاعدة.
 * القيود النهائية تبقى في PostgreSQL، وهذه طبقة تحقق مبكر فقط.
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

const EXAM_TYPES = ["midterm", "final", "quiz", "practical", "oral", "other"] as const;
const EXAM_STATUSES = ["scheduled", "cancelled", "modified", "archived"] as const;

/** وقت بصيغة HH:MM أو HH:MM:SS (ساعة ٠–٢٣). */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/** يطبّع الوقت إلى HH:MM:SS ثابت العرض، أو `null`. */
function parseTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(TIME_RE);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] ?? "00"}`;
}

export interface ExamInput {
  offeringId: string;
  examType?: string | null;
  title?: string | null;
  examDate: string;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes?: string | null;
  location?: string | null;
  status?: string | null;
  notes?: string | null;
}

export interface NormalizedExamInput {
  offeringId: string;
  examType: string;
  title: string | null;
  examDate: string;
  startTime: string | null;
  endTime: string | null;
  durationMinutes: number | null;
  location: string | null;
  status: string;
  notes: string | null;
}

export function validateExamInput(input: ExamInput): ValidationResult<NormalizedExamInput> {
  const errors: FieldErrors<ExamInput> = {};
  if (!isUuid(input.offeringId)) errors.offeringId = "الطرح مطلوب.";

  const type = (input.examType ?? "").trim() || "other";
  if (!EXAM_TYPES.includes(type as (typeof EXAM_TYPES)[number])) {
    errors.examType = "نوع الاختبار غير معروف.";
  }

  if (input.title != null && input.title !== "" && !isBoundedText(input.title, 1, 200)) {
    errors.title = "عنوان الاختبار يجب أن يكون ١–٢٠٠ حرف.";
  }
  if (!isIsoDate(input.examDate)) errors.examDate = "تاريخ الاختبار مطلوب بصيغة صحيحة.";

  // الوقتان معاً أو لا شيء: القاعدة تسمح بأحدهما، لكن التجربة أوضح بالاثنين.
  const hasStart = input.startTime != null && input.startTime !== "";
  const hasEnd = input.endTime != null && input.endTime !== "";
  let start: string | null = null;
  let end: string | null = null;
  if (hasStart !== hasEnd) {
    errors.startTime = "أدخل وقت البداية والنهاية معاً أو اتركهما فارغين.";
  } else if (hasStart && hasEnd) {
    start = parseTime(input.startTime);
    end = parseTime(input.endTime);
    if (start === null) errors.startTime = "وقت البداية غير صالح (HH:MM).";
    if (end === null) errors.endTime = "وقت النهاية غير صالح (HH:MM).";
    if (start !== null && end !== null && end <= start) {
      errors.endTime = "وقت النهاية يجب أن يكون بعد وقت البداية.";
    }
  }

  let duration: number | null = null;
  const rawDuration = (input.durationMinutes ?? "").trim();
  if (rawDuration !== "") {
    if (!/^\d+$/.test(rawDuration) || Number(rawDuration) <= 0) {
      errors.durationMinutes = "المدة يجب أن تكون عدداً صحيحاً موجباً بالدقائق.";
    } else {
      duration = Number(rawDuration);
    }
  }

  if (input.location != null && input.location !== "" && !isBoundedText(input.location, 1, 150)) {
    errors.location = "المكان يجب أن يكون ١–١٥٠ حرفاً.";
  }
  if (input.notes != null && typeof input.notes === "string" && input.notes.trim().length > 2000) {
    errors.notes = "الملاحظات يجب ألا تتجاوز ٢٠٠٠ حرف.";
  }

  const status = (input.status ?? "").trim() || "scheduled";
  if (!EXAM_STATUSES.includes(status as (typeof EXAM_STATUSES)[number])) {
    errors.status = "حالة الاختبار غير معروفة.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return ok({
    offeringId: input.offeringId,
    examType: type,
    title: trimOrNull(input.title),
    examDate: input.examDate,
    startTime: start,
    endTime: end,
    durationMinutes: duration,
    location: trimOrNull(input.location),
    status,
    notes: trimOrNull(input.notes),
  });
}
