/**
 * أساس التحقق (Validation) — دوال نقية بلا اعتماديات خارجية.
 *
 * الغرض: تحقق مبكر على الواجهة/الخادم قبل الإرسال إلى قاعدة البيانات.
 * القيود النهائية تبقى في PostgreSQL (CHECK / FK / RLS).
 */

/** أخطاء مرتبطة بحقول مُدخل معيّن. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** نتيجة تحقق: إما قيمة مُطبَّعة، أو أخطاء حقول. */
export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldErrors<T> };

/** تعبير UUID v4 بصيغة عامة (يقبل أي UUID بصيغة قياسية). */
export const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** نص غير فارغ بعد الإزالة، وبطول أقصى محدد. */
export function isBoundedText(
  value: unknown,
  min: number,
  max: number,
): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max;
}

/** تاريخ بصيغة YYYY-MM-DD وصالح فعلاً. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** عدد صحيح موجب. */
export function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/** نص اختياري: يُطبَّع إلى null إن كان فارغاً. */
export function trimOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** هل النطاق الزمني مرتّب (النهاية ≥ البداية)؟ */
export function isOrderedRange(start: string, end: string): boolean {
  return end >= start;
}

/** يبني نتيجة نجاح. */
export function ok<T>(value: T): ValidationResult<T> {
  return { ok: true, value };
}

/** يبني نتيجة فشل. */
export function fail<T>(errors: FieldErrors<T>): ValidationResult<T> {
  return { ok: false, errors };
}
