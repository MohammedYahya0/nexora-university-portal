/**
 * التحقق من مدخلات الجداول الأسبوعية والمحاضرات المؤرّخة.
 * مطابق لقيود CHECK/FK في `supabase/migrations/015_schedules_and_lectures.sql`
 * (وقيد الاتساق المُضاف في `022_lectures_schedule_same_offering.sql`).
 *
 * كل القيم تصل من النموذج كنصوص، فتُطبَّع هنا إلى الشكل الذي يُرسَل للقاعدة.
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

const SESSION_TYPES = ["lecture", "lab", "tutorial", "seminar", "other"] as const;

/** وقت بصيغة HH:MM أو HH:MM:SS (ساعة ٠–٢٣). */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/** يطبّع الوقت إلى HH:MM:SS ثابت العرض (يسهّل المقارنة)، أو `null`. */
function parseTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.trim().match(TIME_RE);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] ?? "00"}`;
}

/** يطبّع رقم اليوم 0–6، أو `null`. */
function parseDayOfWeek(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!/^[0-6]$/.test(trimmed)) return null;
  return Number(trimmed);
}

/* ============================ الجداول الأسبوعية ============================ */

export interface ScheduleInput {
  offeringId: string;
  /** "0".."6" */
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  room?: string | null;
  sessionType?: string | null;
}

export interface NormalizedScheduleInput {
  offeringId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string | null;
  sessionType: string;
}

export function validateScheduleInput(
  input: ScheduleInput,
): ValidationResult<NormalizedScheduleInput> {
  const errors: FieldErrors<ScheduleInput> = {};
  if (!isUuid(input.offeringId)) errors.offeringId = "الطرح مطلوب.";

  const day = parseDayOfWeek(input.dayOfWeek);
  if (day === null) errors.dayOfWeek = "اختر يوماً صحيحاً (الأحد–السبت).";

  const start = parseTime(input.startTime);
  if (start === null) errors.startTime = "وقت البداية مطلوب (HH:MM).";

  const end = parseTime(input.endTime);
  if (end === null) errors.endTime = "وقت النهاية مطلوب (HH:MM).";
  else if (start !== null && end <= start) {
    errors.endTime = "وقت النهاية يجب أن يكون بعد وقت البداية.";
  }

  if (input.room != null && input.room !== "" && !isBoundedText(input.room, 1, 100)) {
    errors.room = "اسم القاعة يجب أن يكون ١–١٠٠ حرف.";
  }

  const session = (input.sessionType ?? "").trim();
  if (session.length > 0 && !SESSION_TYPES.includes(session as (typeof SESSION_TYPES)[number])) {
    errors.sessionType = "نوع الحصة غير معروف.";
  }

  if (Object.keys(errors).length > 0 || day === null || start === null || end === null) {
    return fail(errors);
  }

  return ok({
    offeringId: input.offeringId,
    dayOfWeek: day,
    startTime: start,
    endTime: end,
    room: trimOrNull(input.room),
    sessionType: session.length > 0 ? session : "lecture",
  });
}

/* ============================ المحاضرات المؤرّخة ============================ */

export interface LectureInput {
  offeringId: string;
  scheduleId?: string | null;
  lectureDate: string;
  startTime?: string | null;
  endTime?: string | null;
  room?: string | null;
  topic?: string | null;
  notes?: string | null;
}

export interface NormalizedLectureInput {
  offeringId: string;
  scheduleId: string | null;
  lectureDate: string;
  startTime: string | null;
  endTime: string | null;
  room: string | null;
  topic: string | null;
  notes: string | null;
}

export function validateLectureInput(
  input: LectureInput,
): ValidationResult<NormalizedLectureInput> {
  const errors: FieldErrors<LectureInput> = {};
  if (!isUuid(input.offeringId)) errors.offeringId = "الطرح مطلوب.";
  if (input.scheduleId != null && input.scheduleId !== "" && !isUuid(input.scheduleId)) {
    errors.scheduleId = "معرّف الحصة غير صالح.";
  }
  if (!isIsoDate(input.lectureDate)) errors.lectureDate = "تاريخ المحاضرة مطلوب.";

  // الوقتان معاً أو لا شيء (القاعدة تسمح بأحدهما، لكن التجربة أوضح بالاثنين).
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

  if (input.room != null && input.room !== "" && !isBoundedText(input.room, 1, 100)) {
    errors.room = "اسم القاعة يجب أن يكون ١–١٠٠ حرف.";
  }
  if (input.topic != null && input.topic !== "" && !isBoundedText(input.topic, 1, 200)) {
    errors.topic = "موضوع المحاضرة يجب أن يكون ١–٢٠٠ حرف.";
  }
  if (
    input.notes != null &&
    input.notes !== "" &&
    typeof input.notes === "string" &&
    input.notes.trim().length > 2000
  ) {
    errors.notes = "الملاحظات يجب ألا تتجاوز ٢٠٠٠ حرف.";
  }

  if (Object.keys(errors).length > 0) return fail(errors);

  return ok({
    offeringId: input.offeringId,
    scheduleId: trimOrNull(input.scheduleId),
    lectureDate: input.lectureDate,
    startTime: start,
    endTime: end,
    room: trimOrNull(input.room),
    topic: trimOrNull(input.topic),
    notes: trimOrNull(input.notes),
  });
}
