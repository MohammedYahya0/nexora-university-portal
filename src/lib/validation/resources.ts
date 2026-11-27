/**
 * التحقق من مدخلات المكتبة الإلكترونية (المرحلة الفرعية F).
 *
 * مطابق لقيود `supabase/migrations/017_resources_and_storage.sql`:
 *   title ٢–٢٠٠، description ≤ ٢٠٠٠، resource_type ضمن قائمة محددة،
 *   سلسلة النطاق (major→college، level→major، cohort→level، section→cohort).
 *
 * حماية الملف (طبقة تطبيق إضافية فوق قيود القاعدة):
 *   - قائمة سماح **حصريّة** للامتدادات (لا ملفات تنفيذية/خطرة)، مع قائمة MIME.
 *   - حد أقصى للحجم أقل من حد الحاوية (٥٠ ميغابايت) بهامش أمان.
 *   - اسم العرض يُنظَّف (لا مسارات/محارف تحكّم)؛ اسم التخزين يُولَّد على الخادم
 *     ولا يعتمد على اسم المستخدم إطلاقاً.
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
import type { AcademicResourceType } from "@/types/academic";

/* ============================ ثوابت الملف ============================ */

/** الحد الأقصى لحجم ملف المكتبة (٢٠ ميغابايت)، أقل من حد الحاوية (٥٠م). */
export const MAX_RESOURCE_BYTES = 20 * 1024 * 1024;

/**
 * امتدادات مسموحة (قائمة سماح حصرية).
 * كل ما ليس هنا — خصوصاً الامتدادات التنفيذية/الخطرة (exe, bat, cmd, sh, ps1,
 * js, jar, msi, apk, html, svg, ...) — مرفوض ضمناً.
 */
export const ALLOWED_EXTENSIONS: readonly string[] = [
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
  "txt",
  "csv",
  "rtf",
  "odt",
  "ods",
  "odp",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "zip",
];

/** أنواع MIME المسموح بها (فحص ثانوي؛ الامتداد هو الحاكم الأساسي). */
export const ALLOWED_MIME_TYPES: readonly string[] = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
  "application/rtf",
  "text/rtf",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "application/zip",
  "application/x-zip-compressed",
  // بعض المتصفحات لا تُبلّغ النوع الدقيق؛ يُقبل مع بقاء فحص الامتداد حاكماً.
  "application/octet-stream",
];

/** أنواع محتوى المورد (مطابقة لقيد `resources_type_chk`). */
const RESOURCE_TYPES: readonly AcademicResourceType[] = [
  "lecture",
  "summary",
  "reference",
  "book",
  "assignment",
  "sample",
  "other",
];

/* ============================ أدوات الملف ============================ */

/**
 * يُنظّف اسم العرض: يزيل المسارات ومحارف التحكّم، ويحدّ الطول.
 * لا يُستخدم اسم التخزين إطلاقاً (يُولَّد على الخادم).
 */
export function sanitizeFileName(name: unknown): string {
  if (typeof name !== "string") return "";
  // إزالة أي مسار (Windows/Linux) والاحتفاظ بالمقطع الأخير.
  const base = name.split(/[\\/]/).pop() ?? "";
  // إزالة محارف التحكّم والنقاط البادئة، وضغط المسافات.
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/^\.+/, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 150);
}

/** يستخرج الامتداد (أحرف/أرقام فقط، بأحرف صغيرة) أو "" إن غاب. */
export function extensionOf(name: string): string {
  const match = /\.([A-Za-z0-9]{1,10})$/.exec(name.trim());
  return match ? match[1].toLowerCase() : "";
}

export interface ResourceFileInput {
  fileName: string;
  mimeType: string;
  size: number;
}

export interface NormalizedResourceFile {
  /** امتداد مُطبَّع (بأحرف صغيرة) يُستخدم في اسم التخزين. */
  extension: string;
  /** اسم عرض منظّف (بيانات فقط، لا يُستخدم في المسار). */
  displayName: string;
}

export type ResourceFileResult =
  | { ok: true; value: NormalizedResourceFile }
  | { ok: false; error: string };

/**
 * يتحقق من الملف: الامتداد (قائمة سماح حصرية)، النوع MIME، والحجم.
 * يعيد الامتداد المُطبَّع واسم العرض المنظّف عند النجاح.
 */
export function validateResourceFile(input: ResourceFileInput): ResourceFileResult {
  const displayName = sanitizeFileName(input.fileName);
  if (displayName.length === 0) {
    return { ok: false, error: "اسم الملف غير صالح." };
  }

  const extension = extensionOf(displayName);
  if (extension.length === 0) {
    return { ok: false, error: "الملف يجب أن يحمل امتداداً معروفاً (مثل pdf أو docx)." };
  }
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return {
      ok: false,
      error: "نوع الملف غير مسموح به. الأنواع التنفيذية والخطرة مرفوضة.",
    };
  }

  const mime = (input.mimeType ?? "").trim().toLowerCase();
  if (mime.length > 0 && !ALLOWED_MIME_TYPES.includes(mime)) {
    return { ok: false, error: "نوع محتوى الملف (MIME) غير مسموح به." };
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { ok: false, error: "الملف فارغ أو حجمه غير صالح." };
  }
  if (input.size > MAX_RESOURCE_BYTES) {
    const mb = Math.round(MAX_RESOURCE_BYTES / (1024 * 1024));
    return { ok: false, error: `حجم الملف يتجاوز الحد الأقصى (${mb} ميغابايت).` };
  }

  return { ok: true, value: { extension, displayName } };
}

/* ============================ بيانات المورد ============================ */

export interface ResourceInput {
  universityId: string;
  title: string;
  description?: string | null;
  resourceType?: string | null;
  courseId?: string | null;
  offeringId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
}

export interface NormalizedResourceInput {
  universityId: string;
  title: string;
  description: string | null;
  resourceType: AcademicResourceType;
  courseId: string | null;
  offeringId: string | null;
  majorId: string | null;
  levelId: string | null;
  cohortId: string | null;
  sectionId: string | null;
}

export function validateResourceInput(
  input: ResourceInput,
): ValidationResult<NormalizedResourceInput> {
  const errors: FieldErrors<ResourceInput> = {};

  if (!isUuid(input.universityId)) errors.universityId = "الجامعة مطلوبة.";
  if (!isBoundedText(input.title, 2, 200)) {
    errors.title = "عنوان المورد مطلوب (٢–٢٠٠ حرف).";
  }
  if (input.description != null && input.description !== "") {
    const trimmed = input.description.trim();
    if (trimmed.length > 2000) {
      errors.description = "الوصف يجب ألا يتجاوز ٢٠٠٠ حرف.";
    }
  }

  const type = (input.resourceType ?? "").trim();
  if (type.length > 0 && !RESOURCE_TYPES.includes(type as AcademicResourceType)) {
    errors.resourceType = "نوع محتوى غير معروف.";
  }

  const normalized: NormalizedResourceInput = {
    universityId: input.universityId,
    title: input.title.trim(),
    description: trimOrNull(input.description),
    resourceType: type.length > 0 ? (type as AcademicResourceType) : "other",
    courseId: trimOrNull(input.courseId),
    offeringId: trimOrNull(input.offeringId),
    majorId: trimOrNull(input.majorId),
    levelId: trimOrNull(input.levelId),
    cohortId: trimOrNull(input.cohortId),
    sectionId: trimOrNull(input.sectionId),
  };

  const ids = ["courseId", "offeringId", "majorId", "levelId", "cohortId", "sectionId"] as const;
  for (const key of ids) {
    const value = normalized[key];
    if (value !== null && !isUuid(value)) errors[key] = "معرّف غير صالح.";
  }

  // سلسلة الأبعاد: لا بُعد أعمق بلا أبيه (قيد القاعدة). لا نطلب «كلية» لأن
  // الكلية تُشتقّ على الخادم من المقرر/التخصص، والطرح يغطّي السلسلة كاملة.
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
