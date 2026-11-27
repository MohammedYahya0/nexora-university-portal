"use server";

/**
 * إجراءات الاختبارات والتقويم المخصّصة (Server Actions) — المرحلة الرابعة (G).
 *
 * لماذا إجراءات مستقلة عن مدير CRUD العام؟
 * - إلغاء الاختبار ونشر حدث التقويم انتقالا حالة بصلاحيات/دلالات مختلفة،
 *   ولا ينبغي أن يكونا تعديلاً حراً في النموذج.
 * - نشر التقويم يتطلب `calendar.publish` (يُتحقق منه هنا، ثم يتحقق منه
 *   الحارس `calendar_publish_guard` في قاعدة البيانات مرة أخرى).
 * - الجامعة/النطاق تُشتقّ من الصف الحالي لا من العميل، والتفويض النهائي لـRLS.
 *
 * لا حذف نهائي: الإلغاء/النشر/الأرشفة كلها تغيير حالة.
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

function validId(id: unknown): id is string {
  return typeof id === "string" && UUID_PATTERN.test(id.trim());
}

/* ============================ إلغاء اختبار ============================ */

/**
 * إلغاء اختبار (-status = 'cancelled') بدل حذفه.
 * يتطلب `exams.manage`؛ والجامعة لسجل التدقيق تُشتقّ من الطرح المرتبط.
 */
export async function cancelExamAction(input: { id: string }): Promise<AcademicActionResult> {
  const auth = await authorize("exams.manage");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  if (!validId(input.id)) {
    return { status: "error", message: "معرّف الاختبار غير صالح." };
  }
  const id = input.id.trim();

  const current = await client
    .from("exams")
    .select("id, status, offering_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "الاختبار غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status === "cancelled") {
    return { status: "error", message: "الاختبار ملغى بالفعل." };
  }
  if (current.data.status === "archived") {
    return { status: "error", message: "لا يمكن إلغاء اختبار مؤرشف." };
  }

  const { data, error } = await client
    .from("exams")
    .update({ status: "cancelled" })
    .eq("id", id)
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر إلغاء الاختبار." };
  }

  const offering = await client
    .from("course_offerings")
    .select("university_id")
    .eq("id", current.data.offering_id)
    .maybeSingle();

  await writeAuditLog(client, {
    action: "exam.cancel",
    entityType: "exam",
    entityId: id,
    oldValues: asJson({ status: current.data.status }),
    newValues: asJson({ status: "cancelled" }),
    universityId: offering.data?.university_id ?? null,
  });

  revalidatePath("/admin/exams");
  revalidatePath("/student/exams");
  revalidatePath("/student/calendar");
  revalidatePath("/admin");
  return { status: "success", message: "تم إلغاء الاختبار بنجاح." };
}

/* ============================ نشر حدث تقويم ============================ */

/**
 * نشر حدث تقويم (status = 'published') — يصبح مرئياً للطلاب ضمن نطاقه.
 * يتطلب `calendar.publish`؛ والحارس في القاعدة يضبط `published_at` ويتحقق
 * من الصلاحية مجدداً. يُرفض نشر حدث منشور أو مؤرشف.
 */
export async function publishCalendarEventAction(input: {
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize("calendar.publish");
  if (!auth.ok) return auth.result;
  const { client } = auth;

  if (!validId(input.id)) {
    return { status: "error", message: "معرّف الحدث غير صالح." };
  }
  const id = input.id.trim();

  const current = await client
    .from("academic_calendar_events")
    .select("id, status, university_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "الحدث غير موجود أو خارج نطاق صلاحيتك." };
  }
  if (current.data.status === "published") {
    return { status: "error", message: "الحدث منشور بالفعل." };
  }
  if (current.data.status === "archived") {
    return { status: "error", message: "لا يمكن نشر حدث مؤرشف." };
  }

  const { data, error } = await client
    .from("academic_calendar_events")
    .update({ status: "published" })
    .eq("id", id)
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر نشر الحدث." };
  }

  await writeAuditLog(client, {
    action: "calendar.publish",
    entityType: "calendar_event",
    entityId: id,
    oldValues: asJson({ status: current.data.status }),
    newValues: asJson({ status: "published" }),
    universityId: current.data.university_id,
  });

  // النشر فقط يُشعر؛ الإلغاء/الأرشفة لا يُطلقان حدثاً في قاعدة البيانات.
  await dispatchNotificationEvents("calendar_event", id);

  revalidatePath("/admin/calendar");
  revalidatePath("/student/calendar");
  revalidatePath("/admin");
  return { status: "success", message: "تم نشر الحدث بنجاح." };
}
