"use server";

/**
 * إجراءات إدارة الطلاب (Server Actions) — المرحلة الثالثة (المهمة D).
 *
 * المبدأ الأمني:
 * - لا نعتمد على الوسيط (`proxy`) ولا على إخفاء الأزرار. كل إجراء يتحقق بنفسه
 *   من الجلسة والصلاحية، والتفويض النهائي يبقى للدوال الآمنة (SECURITY DEFINER)
 *   في قاعدة البيانات.
 * - الإنشاء/التعديل/إنهاء الانتساب تُنفَّذ عبر RPC آمنة في الترحيل 010، ولا
 *   توجد سياسة INSERT على `profiles`/`students`، فلا يمكن للعميل تحديد `user_id`.
 * - البريد الإلكتروني يُحلّ على الخادم داخل القاعدة (`find_profile_by_email`)
 *   ولا يُعاد إلى الواجهة.
 * - لا حذف نهائي: إنهاء الانتساب تغيير حالة، والانتساب السابق يُغلق لا يُستبدل.
 */

import { revalidatePath } from "next/cache";
import { getViewerContext } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";
import {
  validateEnrollmentChangeInput,
  validateEnrollmentEndInput,
  validateStudentCreateInput,
  validateStudentUpdateInput,
  type EnrollmentChangeInput,
  type EnrollmentEndInput,
  type StudentCreateInput,
  type StudentUpdateInput,
} from "@/lib/validation/student";
import type { StudentActionResult } from "@/types/students";

/* ============================ أدوات مساعدة ============================ */

interface DbError {
  message: string;
  code?: string;
}

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function invalidId(): StudentActionResult {
  return { status: "error", message: "معرّف السجل غير صالح." };
}

/** يُبقي النصوص فقط (يحمي من مدخلات غير متوقعة). */
function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** ترجمة أخطاء PostgreSQL الشائعة إلى رسائل عربية واضحة. */
function dbError(error: DbError): StudentActionResult {
  // النص الخام يبقى في سجل الخادم فقط؛ الواجهة تستلم رسالة عربية ثابتة.
  console.error(`[student] خطأ Supabase (${error.code ?? "غير معروف"}): ${error.message}`);
  switch (error.code) {
    case "42501":
      return { status: "error", message: "غير مصرّح بتنفيذ هذه العملية على هذا السجل." };
    case "P0002":
      return { status: "error", message: "السجل المطلوب غير موجود." };
    case "23505":
      return {
        status: "error",
        message: "قيمة مكرّرة: تحقّق من الرقم الجامعي أو من أن الحساب ليس طالباً بالفعل.",
      };
    case "23503":
      return {
        status: "error",
        message: "مرجع غير صالح: تأكّد من أن المستوى والدفعة والشعبة تتبع التخصص المختار.",
      };
    case "23514":
      return { status: "error", message: "قيمة غير مسموح بها وفق قيود قاعدة البيانات." };
    case "22023":
      return { status: "error", message: "قيمة غير صالحة." };
    default:
      return { status: "error", message: "تعذّر إتمام العملية. حاول مرة أخرى." };
  }
}

type AuthorizeResult =
  | { ok: true; client: TypedClient }
  | { ok: false; result: StudentActionResult };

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

/* ============================ الإجراءات المصدَّرة ============================ */

/** إضافة طالب: يربط حساباً موجوداً (بالبريد) وينشئ انتساباً مبدئياً. */
export async function createStudentAction(input: {
  email?: string;
  fullName?: string;
  studentNumber?: string | null;
  majorId?: string;
  levelId?: string;
  cohortId?: string;
  sectionId?: string | null;
}): Promise<StudentActionResult> {
  const auth = await authorize("students.create");
  if (!auth.ok) return auth.result;

  const candidate: StudentCreateInput = {
    email: text(input.email),
    fullName: text(input.fullName),
    studentNumber: optionalText(input.studentNumber),
    majorId: text(input.majorId),
    levelId: text(input.levelId),
    cohortId: text(input.cohortId),
    sectionId: optionalText(input.sectionId),
  };

  const result = validateStudentCreateInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("create_student", {
    p_email: value.email,
    p_full_name: value.fullName,
    p_student_number: value.studentNumber,
    p_major_id: value.majorId,
    p_level_id: value.levelId,
    p_cohort_id: value.cohortId,
    p_section_id: value.sectionId,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/students");
  revalidatePath("/admin");
  return { status: "success", message: "تمت إضافة الطالب وربطه بحسابه." };
}

/** تعديل بيانات الطالب (الاسم/الهاتف/الرقم الجامعي/حالة الحساب). */
export async function updateStudentAction(input: {
  id?: string;
  fullName?: string;
  phone?: string | null;
  studentNumber?: string | null;
  status?: string;
}): Promise<StudentActionResult> {
  const auth = await authorize("students.update");
  if (!auth.ok) return auth.result;

  const id = text(input.id).trim();
  if (!UUID_PATTERN.test(id)) return invalidId();

  const candidate: StudentUpdateInput = {
    fullName: text(input.fullName),
    phone: optionalText(input.phone),
    studentNumber: optionalText(input.studentNumber),
    status: text(input.status) as StudentUpdateInput["status"],
  };

  const result = validateStudentUpdateInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("update_student", {
    p_student_id: id,
    p_full_name: value.fullName,
    p_phone: value.phone,
    p_student_number: value.studentNumber,
    p_status: value.status,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/admin");
  return { status: "success", message: "تم تحديث بيانات الطالب." };
}

/** ترقية/نقل الطالب: يُغلق الانتساب السارٍ ويُنشأ جديد (داخل معاملة واحدة). */
export async function changeEnrollmentAction(input: {
  id?: string;
  majorId?: string;
  levelId?: string;
  cohortId?: string;
  sectionId?: string | null;
  reason?: string | null;
}): Promise<StudentActionResult> {
  const auth = await authorize("students.enrollment.manage");
  if (!auth.ok) return auth.result;

  const id = text(input.id).trim();
  if (!UUID_PATTERN.test(id)) return invalidId();

  const candidate: EnrollmentChangeInput = {
    majorId: text(input.majorId),
    levelId: text(input.levelId),
    cohortId: text(input.cohortId),
    sectionId: optionalText(input.sectionId),
    reason: optionalText(input.reason),
  };

  const result = validateEnrollmentChangeInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;

  // حماية إضافية: نتحقق أن الطالب مرئي ضمن نطاق المنفذ وفق RLS قبل استدعاء
  // الدالة الآمنة (set_student_enrollment تتحقق من النطاق المستهدف فقط).
  const visible = await auth.client
    .from("students")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (visible.error) return dbError(visible.error);
  if (!visible.data) {
    return { status: "error", message: "الطالب غير موجود أو خارج نطاقك." };
  }

  const { error } = await auth.client.rpc("set_student_enrollment", {
    p_student_id: id,
    p_major_id: value.majorId,
    p_level_id: value.levelId,
    p_cohort_id: value.cohortId,
    p_section_id: value.sectionId,
    p_reason: value.reason,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/admin");
  return { status: "success", message: "تم تحديث الانتساب الأكاديمي." };
}

/** إنهاء الانتساب السارٍ بحالة نهائية (منتهٍ/متخرج/منسحب). */
export async function endEnrollmentAction(input: {
  id?: string;
  status?: string;
  reason?: string | null;
}): Promise<StudentActionResult> {
  const auth = await authorize("students.enrollment.manage");
  if (!auth.ok) return auth.result;

  const id = text(input.id).trim();
  if (!UUID_PATTERN.test(id)) return invalidId();

  const candidate: EnrollmentEndInput = {
    status: text(input.status) as EnrollmentEndInput["status"],
    reason: optionalText(input.reason),
  };

  const result = validateEnrollmentEndInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("end_student_enrollment", {
    p_student_id: id,
    p_status: value.status,
    p_reason: value.reason,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${id}`);
  revalidatePath("/admin");
  return { status: "success", message: "تم إنهاء الانتساب الأكاديمي." };
}
