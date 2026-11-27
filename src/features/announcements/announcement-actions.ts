"use server";

/**
 * إجراءات الإعلانات والاستهداف (Server Actions) — المرحلة الرابعة (E).
 *
 * لماذا إجراءات مستقلة؟ النشر والأرشفة ليسا تعديلاً حراً، بل انتقالا حالة
 * بصلاحيات مختلفة (`announcements.publish` للنشر). كما أن `announcement_targets`
 * جدول إضافة/حذف صريحان بلا حالة ولا أرشفة، فلا يصلح له مدير CRUD العام.
 *
 * المبدأ الأمني نفسه: كل إجراء يتحقق من الجلسة والصلاحية، والتفويض النهائي
 * لـRLS في القاعدة (`announcement_manageable` / `announcement_target_in_scope`)،
 * والجامعة تُشتقّ من الإعلان ولا تُقبل من العميل.
 */

import { revalidatePath } from "next/cache";
import { getViewerContext } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import {
  asJson,
  getAcademicClient,
  writeAuditLog,
  type TypedClient,
} from "@/lib/data/academic";
import { validateAnnouncementTargetInput } from "@/lib/validation/announcements";
import { dispatchNotificationEvents } from "@/features/notifications/server/notification-events";
import type { AcademicActionResult } from "@/types/academic";

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

interface DbError {
  message: string;
  code?: string;
}

/** ترجمة أخطاء PostgreSQL الشائعة إلى رسائل عربية واضحة. */
function dbError(error: DbError): AcademicActionResult {
  switch (error.code) {
    case "23505":
      return { status: "error", message: "هذا الجمهور مستهدف بالفعل (تكرار)." };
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

/** إعادة التحقق من مسارات الإعلانات بعد أي تغيير. */
function revalidateAnnouncement(id?: string): void {
  revalidatePath("/admin/announcements");
  if (id) revalidatePath(`/admin/announcements/${id}`);
  revalidatePath("/admin");
}

/* ============================ النشر ============================ */

/**
 * نشر إعلان (نقل الحالة إلى `published`).
 * يتطلب `announcements.publish` (و`announcements.manage` عبر RLS للتحديث).
 * يُرفض النشر إن كان الإعلان منشوراً/مؤرشفاً، أو موجّهاً بلا جمهور محدد.
 */
export async function publishAnnouncementAction(input: {
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize("announcements.publish");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف الإعلان غير صالح." };
  }

  const current = await client
    .from("announcements")
    .select("id, status, audience_scope, university_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "الإعلان غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status === "published") {
    return { status: "error", message: "الإعلان منشور بالفعل." };
  }
  if (current.data.status === "archived") {
    return { status: "error", message: "لا يمكن نشر إعلان مؤرشف." };
  }

  if (current.data.audience_scope === "targeted") {
    const targets = await client
      .from("announcement_targets")
      .select("id")
      .eq("announcement_id", id);
    if (targets.error) return dbError(targets.error);
    if ((targets.data ?? []).length === 0) {
      return {
        status: "error",
        message: "لا يمكن نشر إعلان موجّه بلا جمهور محدد. أضف جمهوراً أولاً.",
      };
    }
  }

  const { data, error } = await client
    .from("announcements")
    .update({ status: "published" })
    .eq("id", id)
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر نشر الإعلان." };
  }

  await writeAuditLog(client, {
    action: "announcement.publish",
    entityType: "announcement",
    entityId: id,
    oldValues: asJson({ status: current.data.status }),
    newValues: asJson({ status: "published" }),
    universityId: current.data.university_id,
  });

  // الإشعار تابع لنجاح النشر، ولا يُفشله إن تعذّر (التفاصيل في سجل الخادم).
  await dispatchNotificationEvents("announcement", id);

  revalidateAnnouncement(id);
  return { status: "success", message: "تم نشر الإعلان بنجاح." };
}

/* ============================ الجمهور المستهدف ============================ */

/**
 * إضافة صف جمهور مستهدف لإعلان موجّه.
 * يتطلب `announcements.manage`؛ والجامعة تُشتقّ من الإعلان (لا من العميل).
 */
export async function addAnnouncementTargetAction(input: {
  announcementId: string;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
}): Promise<AcademicActionResult> {
  const auth = await authorize("announcements.manage");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const result = validateAnnouncementTargetInput({
    announcementId: input.announcementId ?? "",
    collegeId: input.collegeId ?? null,
    departmentId: input.departmentId ?? null,
    majorId: input.majorId ?? null,
    levelId: input.levelId ?? null,
    cohortId: input.cohortId ?? null,
    sectionId: input.sectionId ?? null,
  });
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من حقول الجمهور المستهدف.",
      fieldErrors: fieldErrorsOf(result.errors),
    };
  }
  const v = result.value;

  const announcement = await client
    .from("announcements")
    .select("id, status, audience_scope, university_id")
    .eq("id", v.announcementId)
    .maybeSingle();
  if (announcement.error) return dbError(announcement.error);
  if (!announcement.data) {
    return { status: "error", message: "الإعلان غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (announcement.data.audience_scope !== "targeted") {
    return {
      status: "error",
      message: "الجمهور المستهدف متاح للإعلانات الموجّهة فقط. غيّر نطاق الجمهور إلى «موجّه» أولاً.",
    };
  }
  if (announcement.data.status === "archived") {
    return { status: "error", message: "لا يمكن تعديل جمهور إعلان مؤرشف." };
  }

  const { data, error } = await client
    .from("announcement_targets")
    .insert({
      announcement_id: v.announcementId,
      university_id: announcement.data.university_id,
      college_id: v.collegeId,
      department_id: v.departmentId,
      major_id: v.majorId,
      level_id: v.levelId,
      cohort_id: v.cohortId,
      section_id: v.sectionId,
    })
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر إضافة الجمهور." };
  }

  await writeAuditLog(client, {
    action: "announcement.target.add",
    entityType: "announcement_target",
    entityId: data.id,
    newValues: asJson({
      announcement_id: v.announcementId,
      university_id: announcement.data.university_id,
      college_id: v.collegeId,
      department_id: v.departmentId,
      major_id: v.majorId,
      level_id: v.levelId,
      cohort_id: v.cohortId,
      section_id: v.sectionId,
    }),
    universityId: announcement.data.university_id,
  });

  revalidateAnnouncement(v.announcementId);
  return { status: "success", message: "تمت إضافة الجمهور المستهدف بنجاح." };
}

/**
 * حذف صف جمهور مستهدف (حذف صريح مسموح لهذا الجدول).
 * يتطلب `announcements.manage`؛ ويُرفض حذف آخر جمهور لإعلان **منشور** موجّه
 * (لأنه سيترك إعلاناً منشوراً بلا جمهور — قيد طبقة التطبيق، انظر 08-open-questions).
 */
export async function removeAnnouncementTargetAction(input: {
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize("announcements.manage");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف الجمهور غير صالح." };
  }

  const current = await client
    .from("announcement_targets")
    .select(
      "id, announcement_id, university_id, college_id, department_id, major_id, level_id, cohort_id, section_id",
    )
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "الجمهور غير موجود أو خارج نطاق صلاحيتك." };
  }

  const announcement = await client
    .from("announcements")
    .select("id, status, audience_scope")
    .eq("id", current.data.announcement_id)
    .maybeSingle();
  if (announcement.error) return dbError(announcement.error);
  if (!announcement.data) {
    return { status: "error", message: "الإعلان غير موجود أو خارج نطاق صلاحيتك." };
  }

  if (
    announcement.data.status === "published" &&
    announcement.data.audience_scope === "targeted"
  ) {
    const remaining = await client
      .from("announcement_targets")
      .select("id")
      .eq("announcement_id", current.data.announcement_id);
    if (remaining.error) return dbError(remaining.error);
    if ((remaining.data ?? []).length <= 1) {
      return {
        status: "error",
        message:
          "لا يمكن حذف الجمهور الأخير لإعلان منشور. أضف جمهوراً بديلاً أو أرشف الإعلان أولاً.",
      };
    }
  }

  const { error } = await client
    .from("announcement_targets")
    .delete()
    .eq("id", id);
  if (error) return dbError(error);

  await writeAuditLog(client, {
    action: "announcement.target.remove",
    entityType: "announcement_target",
    entityId: id,
    oldValues: asJson({
      announcement_id: current.data.announcement_id,
      university_id: current.data.university_id,
      college_id: current.data.college_id,
      department_id: current.data.department_id,
      major_id: current.data.major_id,
      level_id: current.data.level_id,
      cohort_id: current.data.cohort_id,
      section_id: current.data.section_id,
    }),
    universityId: current.data.university_id,
  });

  revalidateAnnouncement(current.data.announcement_id);
  return { status: "success", message: "تم حذف الجمهور المستهدف بنجاح." };
}
