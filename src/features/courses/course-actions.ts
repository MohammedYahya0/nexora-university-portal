"use server";

/**
 * إجراءات ربط المقرر بالتخصص/المستوى (Server Actions) — المرحلة الرابعة (C).
 *
 * لماذا إجراءات مستقلة؟ جدول `course_major_levels` لا يملك حالة ولا أرشفة، بل
 * إضافة/حذف صريحان، فلا يصلح له مدير CRUD العام. المبدأ الأمني نفسه: كل إجراء
 * يتحقق من الجلسة والصلاحية (`courses.manage`)، والتفويض النهائي لـRLS في
 * القاعدة (`course_manageable`). الجامعة تُشتقّ من المقرر لسجل التدقيق ولا
 * تُقبل من العميل.
 */

import { revalidatePath } from "next/cache";
import { getViewerContext } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  asJson,
  getAcademicClient,
  writeAuditLog,
  type TypedClient,
} from "@/lib/data/academic";
import { validateCourseLinkInput } from "@/lib/validation/courses";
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
      return { status: "error", message: "هذا الربط موجود بالفعل (تكرار)." };
    case "23503":
      return {
        status: "error",
        message: "مرجع غير صالح: تأكّد من وجود المقرر والتخصص والمستوى وضمن نطاقك.",
      };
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

async function authorize(): Promise<AuthorizeResult> {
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
  if (!hasPermission(context, "courses.manage")) {
    return {
      ok: false,
      result: { status: "error", message: "لا تملك الصلاحية اللازمة لهذه العملية." },
    };
  }
  return { ok: true, client };
}

/** إضافة ربط مقرر بتخصص/مستوى (المستوى اختياري = كل مستويات التخصص). */
export async function addCourseLinkAction(input: {
  courseId: string;
  majorId: string;
  levelId?: string | null;
}): Promise<AcademicActionResult> {
  const auth = await authorize();
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const result = validateCourseLinkInput({
    courseId: input.courseId ?? "",
    majorId: input.majorId ?? "",
    levelId: input.levelId ?? null,
  });
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: fieldErrorsOf(result.errors),
    };
  }

  if (result.value.levelId) {
    const level = await client
      .from("levels")
      .select("major_id")
      .eq("id", result.value.levelId)
      .maybeSingle();
    if (level.error) return { status: "error", message: "تعذّر التحقق من المستوى." };
    if (!level.data || level.data.major_id !== result.value.majorId) {
      return {
        status: "error",
        message: "المستوى المختار لا يتبع التخصص.",
        fieldErrors: { levelId: "المستوى لا يتبع التخصص." },
      };
    }
  }

  const { data, error } = await client
    .from("course_major_levels")
    .insert({
      course_id: result.value.courseId,
      major_id: result.value.majorId,
      level_id: result.value.levelId,
    })
    .select("id")
    .single();
  if (error || !data) {
    return error ? dbError(error) : { status: "error", message: "تعذّر إضافة الربط." };
  }

  const course = await client
    .from("courses")
    .select("university_id")
    .eq("id", result.value.courseId)
    .maybeSingle();
  await writeAuditLog(client, {
    action: "course.link.add",
    entityType: "course_major_level",
    entityId: data.id,
    newValues: asJson({
      course_id: result.value.courseId,
      major_id: result.value.majorId,
      level_id: result.value.levelId,
    }),
    universityId: course.data?.university_id ?? null,
  });

  revalidatePath(`/admin/courses/${result.value.courseId}`);
  revalidatePath("/admin/courses");

  return { status: "success", message: "تم ربط المقرر بالتخصص بنجاح." };
}

/** حذف ربط مقرر بتخصص/مستوى (حذف صريح مسموح لهذا الجدول فقط). */
export async function removeCourseLinkAction(input: {
  id: string;
}): Promise<AcademicActionResult> {
  const auth = await authorize();
  if (!auth.ok) return auth.result;
  const { client } = auth;

  const id = typeof input.id === "string" ? input.id.trim() : "";
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف الربط غير صالح." };
  }

  const current = await client
    .from("course_major_levels")
    .select("course_id, major_id, level_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return dbError(current.error);
  if (!current.data) {
    return { status: "error", message: "الربط غير موجود أو خارج نطاق صلاحيتك." };
  }

  const { error } = await client.from("course_major_levels").delete().eq("id", id);
  if (error) return dbError(error);

  const course = await client
    .from("courses")
    .select("university_id")
    .eq("id", current.data.course_id)
    .maybeSingle();
  await writeAuditLog(client, {
    action: "course.link.remove",
    entityType: "course_major_level",
    entityId: id,
    oldValues: asJson({
      course_id: current.data.course_id,
      major_id: current.data.major_id,
      level_id: current.data.level_id,
    }),
    universityId: course.data?.university_id ?? null,
  });

  revalidatePath(`/admin/courses/${current.data.course_id}`);
  revalidatePath("/admin/courses");

  return { status: "success", message: "تم حذف الربط بنجاح." };
}
