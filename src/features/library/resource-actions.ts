"use server";

/**
 * إجراءات المكتبة الإلكترونية (Server Actions) — المرحلة الرابعة (المرحلة الفرعية F).
 *
 * لماذا إجراءات مستقلة؟ رفع الملف يستقبل `FormData` (لا قيم نصية فقط)، ويُنفَّذ
 * على مرحلتين: إدراج صف `resources` أولاً ثم رفع الملف إلى الحاوية الخاصة. كذلك
 * التنزيل يتطلب توليد signed URL قصير العمر على الخادم بعد فحص صلاحية الصف.
 *
 * المبدأ الأمني نفسه المتبع في المراحل الفرعية السابقة:
 * - كل إجراء يتحقق من الجلسة والصلاحية (`library.manage` للكتابة، `library.read`
 *   للتنزيل)، والتفويض النهائي لـRLS في القاعدة.
 * - النطاق (الجامعة/الكلية) يُشتقّ على الخادم من الطرح/المقرر/التخصص ولا يُقبل
 *   من العميل؛ ومسار التخزين يُولَّد من `university_id` و`resource_id` (لا من اسم
 *   المستخدم أو اسم الملف).
 * - لا رابط عام للملف؛ التنزيل عبر signed URL بعد فحص صف المورد عبر RLS.
 *
 * معالجة الفشل: إن نجح إدراج الصف وفشل الرفع، يُؤرشف الصف (لا ملف يتيم، ولا
 * صفّ نشط يشير إلى ملف غير موجود). لا سياسة DELETE على الحاوية (قرار مُوثَّق).
 */

import { revalidatePath } from "next/cache";
import { getCurrentUser, getViewerContext } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import {
  asJson,
  getAcademicClient,
  writeAuditLog,
  type TypedClient,
} from "@/lib/data/academic";
import {
  validateResourceFile,
  validateResourceInput,
  type NormalizedResourceInput,
} from "@/lib/validation/resources";
import { dispatchNotificationEvents } from "@/features/notifications/server/notification-events";
import type { AcademicActionResult } from "@/types/academic";
import type { Database } from "@/types/database";

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

/** اسم الحاوية الخاصة التي تُخزَّن فيها ملفات المكتبة. */
const BUCKET = "academic-files";

/** عمر signed URL بالثواني (قصير جداً؛ يُعاد توليده عند كل تنزيل). */
const SIGNED_URL_TTL_SECONDS = 60;

interface DbError {
  message: string;
  code?: string;
}

/** ترجمة أخطاء PostgreSQL الشائعة إلى رسائل عربية واضحة. */
function dbError(error: DbError): AcademicActionResult {
  switch (error.code) {
    case "23503":
      return {
        status: "error",
        message: "مرجع غير صالح: تأكّد من وجود العنصر وضمن نطاقك.",
      };
    case "23514":
      return { status: "error", message: "قيمة غير مسموح بها وفق قيود قاعدة البيانات." };
    case "42501":
      return { status: "error", message: "غير مصرّح بتنفيذ هذه العملية على هذا السجل." };
    default:
      return { status: "error", message: "تعذّر حفظ التغييرات. حاول مرة أخرى." };
  }
}

/** يحوّل كائن الأخطاء إلى خريطة نصية نظيفة. */
function fieldErrorsOf(errors: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors)) {
    if (typeof value === "string" && value.length > 0) out[key] = value;
  }
  return out;
}

/** يقرأ قيمة نصية من `FormData` ويطبّعها (فارغ → ""). */
function str(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

type AuthorizeResult =
  | { ok: true; client: TypedClient }
  | { ok: false; result: AcademicActionResult };

async function authorize(permission: PermissionKey): Promise<AuthorizeResult> {
  const client = await getAcademicClient();
  if (!client) {
    return {
      ok: false,
      result: { status: "error", message: "خدمة البيانات غير مهيأة على هذا الخادم." },
    };
  }
  const context = await getViewerContext();
  if (!context) {
    return {
      ok: false,
      result: { status: "error", message: "الجلسة غير صالحة. سجّل الدخول من جديد." },
    };
  }
  if (!hasPermission(context, permission)) {
    return {
      ok: false,
      result: { status: "error", message: "لا تملك الصلاحية اللازمة لهذه العملية." },
    };
  }
  return { ok: true, client };
}

/** إعادة التحقق من مسارات المكتبة بعد أي تغيير. */
function revalidateLibrary(): void {
  revalidatePath("/admin/resources");
  revalidatePath("/admin");
}

/* ============================ اشتقاق النطاق ============================ */

interface ResolvedScope {
  universityId: string;
  collegeId: string | null;
}

type ScopeResult =
  | { ok: true; value: ResolvedScope }
  | { ok: false; message: string };

/**
 * يشتقّ الجامعة (والكلية) على الخادم من الطرح ثم المقرر ثم التخصص، وإلا من
 * الجامعة المُرسلة للمورد العام. لا يُوثق بأي معرّف نطاق من العميل.
 */
async function resolveScope(
  client: TypedClient,
  input: NormalizedResourceInput,
): Promise<ScopeResult> {
  if (input.offeringId) {
    const res = await client
      .from("course_offerings")
      .select("id, university_id, college_id")
      .eq("id", input.offeringId)
      .maybeSingle();
    if (res.error) return { ok: false, message: dbError(res.error).message };
    if (!res.data) return { ok: false, message: "الطرح غير موجود أو خارج نطاق صلاحيتك." };
    return { ok: true, value: { universityId: res.data.university_id, collegeId: res.data.college_id } };
  }

  if (input.courseId) {
    const res = await client
      .from("courses")
      .select("id, university_id, college_id")
      .eq("id", input.courseId)
      .maybeSingle();
    if (res.error) return { ok: false, message: dbError(res.error).message };
    if (!res.data) return { ok: false, message: "المقرر غير موجود أو خارج نطاق صلاحيتك." };

    let collegeId = res.data.college_id;
    if (input.majorId) {
      const major = await client
        .from("majors")
        .select("id, college_id")
        .eq("id", input.majorId)
        .maybeSingle();
      if (major.error) return { ok: false, message: dbError(major.error).message };
      if (!major.data) return { ok: false, message: "التخصص غير موجود أو خارج نطاق صلاحيتك." };
      collegeId = major.data.college_id;
    }
    return { ok: true, value: { universityId: res.data.university_id, collegeId } };
  }

  // مورد عام: الجامعة من العميل (مطلوبة)، والكلية تُشتقّ من التخصص إن وُجد.
  let collegeId: string | null = null;
  if (input.majorId) {
    const major = await client
      .from("majors")
      .select("id, college_id")
      .eq("id", input.majorId)
      .maybeSingle();
    if (major.error) return { ok: false, message: dbError(major.error).message };
    if (!major.data) return { ok: false, message: "التخصص غير موجود أو خارج نطاق صلاحيتك." };
    collegeId = major.data.college_id;
  }
  return { ok: true, value: { universityId: input.universityId, collegeId } };
}

/* ============================ الرفع ============================ */

/**
 * إنشاء مورد مكتبة: إدراج الصف ثم رفع الملف إلى الحاوية الخاصة.
 * يتطلب `library.manage`؛ والنطاق يُشتقّ على الخادم.
 */
export async function createResourceAction(
  formData: FormData,
): Promise<AcademicActionResult> {
  const auth = await authorize("library.manage");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "الجلسة غير صالحة. سجّل الدخول من جديد." };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return {
      status: "error",
      message: "الملف مطلوب.",
      fieldErrors: { file: "اختر ملفاً للرفع." },
    };
  }

  const fileResult = validateResourceFile({
    fileName: file.name,
    mimeType: file.type,
    size: file.size,
  });
  if (!fileResult.ok) {
    return { status: "error", message: fileResult.error, fieldErrors: { file: fileResult.error } };
  }

  const data = validateResourceInput({
    universityId: str(formData.get("universityId")),
    title: str(formData.get("title")),
    description: str(formData.get("description")) || null,
    resourceType: str(formData.get("resourceType")) || null,
    courseId: str(formData.get("courseId")) || null,
    offeringId: str(formData.get("offeringId")) || null,
    majorId: str(formData.get("majorId")) || null,
    levelId: str(formData.get("levelId")) || null,
    cohortId: str(formData.get("cohortId")) || null,
    sectionId: str(formData.get("sectionId")) || null,
  });
  if (!data.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: fieldErrorsOf(data.errors),
    };
  }
  const v = data.value;

  const scope = await resolveScope(client, v);
  if (!scope.ok) return { status: "error", message: scope.message };

  const resourceId = crypto.randomUUID();
  // مسار آمن لا يعتمد على اسم المستخدم ولا على اسم الملف الأصلي:
  //   <university_id>/<resource_id>.<ext>
  const storagePath = `${scope.value.universityId}/${resourceId}.${fileResult.value.extension}`;

  const payload: Database["public"]["Tables"]["resources"]["Insert"] = {
    id: resourceId,
    university_id: scope.value.universityId,
    college_id: scope.value.collegeId,
    course_id: v.offeringId ? null : v.courseId,
    offering_id: v.offeringId,
    major_id: v.offeringId ? null : v.majorId,
    level_id: v.offeringId ? null : v.levelId,
    cohort_id: v.offeringId ? null : v.cohortId,
    section_id: v.offeringId ? null : v.sectionId,
    title: v.title,
    description: v.description,
    resource_type: v.resourceType,
    storage_path: storagePath,
    file_name: fileResult.value.displayName,
    mime_type: file.type || null,
    file_size: file.size,
    status: "active",
    uploaded_by: user.id,
  };

  const inserted = await client
    .from("resources")
    .insert(payload)
    .select("id")
    .single();
  if (inserted.error || !inserted.data) {
    return inserted.error
      ? dbError(inserted.error)
      : { status: "error", message: "تعذّر إنشاء سجل المورد." };
  }

  const upload = await client.storage.from(BUCKET).upload(storagePath, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (upload.error) {
    // أرشفة السجل لتفادي صفّ نشط يشير إلى ملف غير موجود (لا حذف نهائي).
    await client.from("resources").update({ status: "archived" }).eq("id", resourceId);
    return {
      status: "error",
      message: "تعذّر رفع الملف إلى التخزين. لم يُنشأ المورد (أُرشف السجل).",
    };
  }

  await writeAuditLog(client, {
    action: "resource.create",
    entityType: "resource",
    entityId: resourceId,
    newValues: asJson({ ...payload, storage_path: storagePath }),
    universityId: scope.value.universityId,
  });

  // بعد نجاح الرفع فقط: صف المورد النشط هو الذي يُطلق حدث «إنشاء».
  await dispatchNotificationEvents("resource", resourceId);

  revalidateLibrary();
  return { status: "success", message: "تم رفع المورد بنجاح." };
}

/* ============================ الأرشفة ============================ */

/**
 * أرشفة مورد (تغيير الحالة إلى `archived`؛ لا حذف نهائي).
 * يتطلب `library.manage`؛ والتفويض النهائي لـRLS.
 */
export async function archiveResourceAction(input: {
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize("library.manage");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف المورد غير صالح." };
  }

  const current = await client
    .from("resources")
    .select("id, status, university_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "المورد غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status === "archived") {
    return { status: "error", message: "المورد مؤرشف بالفعل." };
  }

  const { data, error } = await client
    .from("resources")
    .update({ status: "archived" })
    .eq("id", id)
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّرت أرشفة المورد." };
  }

  await writeAuditLog(client, {
    action: "resource.archive",
    entityType: "resource",
    entityId: id,
    oldValues: asJson({ status: current.data.status }),
    newValues: asJson({ status: "archived" }),
    universityId: current.data.university_id,
  });

  revalidateLibrary();
  return { status: "success", message: "تمت أرشفة المورد بنجاح." };
}

/* ============================ التنزيل المحمي ============================ */

export type ResourceDownloadResult =
  | { status: "success"; url: string; fileName: string }
  | { status: "error"; message: string };

/**
 * يولّد signed URL قصير العمر لتنزيل مورد.
 * يتطلب `library.read`؛ ويُقرأ صف المورد عبر RLS أولاً (فحص دقيق بالنطاق أو
 * انتساب الطالب)، ثم يُولَّد الرابط من `storage_path` المخزَّن — لا من مدخل
 * العميل. الرابط ينتهي خلال دقيقة، ولا يُخزَّن ولا يُسجَّل.
 */
export async function createResourceDownloadUrlAction(input: {
  id: string;
}): Promise<ResourceDownloadResult> {
  const auth = await authorize("library.read");
  if (!auth.ok) return { status: "error", message: auth.result.message };
  const { client } = auth;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف المورد غير صالح." };
  }

  const current = await client
    .from("resources")
    .select("id, storage_path, file_name, status")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return { status: "error", message: dbError(current.error).message };
  if (!current.data) {
    return { status: "error", message: "المورد غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status !== "active") {
    return { status: "error", message: "لا يمكن تنزيل مورد مؤرشف." };
  }

  const fileName = current.data.file_name ?? "resource";
  const signed = await client.storage
    .from(BUCKET)
    .createSignedUrl(current.data.storage_path, SIGNED_URL_TTL_SECONDS, {
      download: fileName,
    });
  if (signed.error || !signed.data) {
    return { status: "error", message: "تعذّر تجهيز رابط التنزيل. حاول مرة أخرى." };
  }

  return { status: "success", url: signed.data.signedUrl, fileName };
}
