"use server";

/**
 * إجراءات إدارة المندوبين (Server Actions) — المرحلة الثالثة (المهمة E).
 *
 * المبدأ الأمني:
 * - لا نعتمد على الوسيط ولا على إخفاء الأزرار. كل إجراء يتحقق بنفسه من الجلسة
 *   والصلاحية، والتفويض النهائي للدوال الآمنة (SECURITY DEFINER) في القاعدة.
 * - التعيين/التعديل/الإغلاق عبر RPC آمنة في الترحيل 011، ولا سياسة INSERT/UPDATE
 *   على `delegate_assignments`، فلا يمكن للعميل توسيع نطاقه أو منح نفسه صلاحية.
 * - البريد يُحلّ على الخادم داخل القاعدة (`find_profile_by_email`) ولا يُعاد للواجهة.
 * - لا حذف نهائي: الإنهاء/الإيقاف/الأرشفة تغيير حالة، والسجل يبقى في التاريخ.
 */

import { revalidatePath } from "next/cache";
import { getViewerContext } from "@/lib/auth";
import { hasPermission, type PermissionKey } from "@/lib/permissions";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";
import {
  validateDelegateAssignInput,
  validateDelegateStatusInput,
  validateDelegateUpdateInput,
  type DelegateAssignInput,
  type DelegateStatusInput,
  type DelegateUpdateInput,
} from "@/lib/validation/delegate";
import type { DelegateActionResult } from "@/types/delegates";

/* ============================ أدوات مساعدة ============================ */

interface DbError {
  message: string;
  code?: string;
}

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** ترجمة أخطاء PostgreSQL الشائعة إلى رسائل عربية واضحة. */
function dbError(error: DbError): DelegateActionResult {
  // النص الخام يبقى في سجل الخادم فقط؛ الواجهة تستلم رسالة عربية ثابتة.
  console.error(`[delegate] خطأ Supabase (${error.code ?? "غير معروف"}): ${error.message}`);
  switch (error.code) {
    case "42501":
      return { status: "error", message: "غير مصرّح بتنفيذ هذه العملية على هذا التكليف." };
    case "P0002":
      return { status: "error", message: "السجل المطلوب غير موجود." };
    case "23503":
      return {
        status: "error",
        message: "مرجع غير صالح: تأكّد من أن القسم/التخصص/المستوى/الدفعة/الشعبة تتبع النطاق المختار.",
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
  | { ok: false; result: DelegateActionResult };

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

/** تعيين مندوب: يربط حساباً موجوداً (بالبريد) بتكليف بنطاق أكاديمي محدد. */
export async function assignDelegateAction(input: {
  email?: string;
  universityId?: string;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}): Promise<DelegateActionResult> {
  const auth = await authorize("delegates.assign");
  if (!auth.ok) return auth.result;

  const candidate: DelegateAssignInput = {
    email: text(input.email),
    universityId: text(input.universityId),
    collegeId: optionalText(input.collegeId),
    departmentId: optionalText(input.departmentId),
    majorId: optionalText(input.majorId),
    levelId: optionalText(input.levelId),
    cohortId: optionalText(input.cohortId),
    sectionId: optionalText(input.sectionId),
    startDate: optionalText(input.startDate),
    endDate: optionalText(input.endDate),
  };

  const result = validateDelegateAssignInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("assign_delegate", {
    p_email: value.email,
    p_university_id: value.universityId,
    p_college_id: value.collegeId,
    p_department_id: value.departmentId,
    p_major_id: value.majorId,
    p_level_id: value.levelId,
    p_cohort_id: value.cohortId,
    p_section_id: value.sectionId,
    p_start_date: value.startDate,
    p_end_date: value.endDate,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/delegates");
  revalidatePath("/admin");
  return { status: "success", message: "تم تعيين المندوب بنجاح." };
}

/** تعديل نطاق/تواريخ تكليف سارٍ (الجامعة ثابتة). */
export async function updateDelegateAction(input: {
  assignmentId?: string;
  collegeId?: string | null;
  departmentId?: string | null;
  majorId?: string | null;
  levelId?: string | null;
  cohortId?: string | null;
  sectionId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}): Promise<DelegateActionResult> {
  const auth = await authorize("delegates.assign");
  if (!auth.ok) return auth.result;

  const id = text(input.assignmentId).trim();
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف التكليف غير صالح." };
  }

  const candidate: DelegateUpdateInput = {
    assignmentId: id,
    collegeId: optionalText(input.collegeId),
    departmentId: optionalText(input.departmentId),
    majorId: optionalText(input.majorId),
    levelId: optionalText(input.levelId),
    cohortId: optionalText(input.cohortId),
    sectionId: optionalText(input.sectionId),
    startDate: optionalText(input.startDate),
    endDate: optionalText(input.endDate),
  };

  const result = validateDelegateUpdateInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("update_delegate", {
    p_assignment_id: value.assignmentId,
    p_college_id: value.collegeId,
    p_department_id: value.departmentId,
    p_major_id: value.majorId,
    p_level_id: value.levelId,
    p_cohort_id: value.cohortId,
    p_section_id: value.sectionId,
    p_start_date: value.startDate,
    p_end_date: value.endDate,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/delegates");
  revalidatePath("/admin");
  return { status: "success", message: "تم تحديث التكليف." };
}

/** إنهاء/إيقاف/أرشفة تكليف سارٍ (تغيير حالة بلا حذف). */
export async function setDelegateStatusAction(input: {
  assignmentId?: string;
  status?: string;
  reason?: string | null;
}): Promise<DelegateActionResult> {
  const auth = await authorize("delegates.revoke");
  if (!auth.ok) return auth.result;

  const id = text(input.assignmentId).trim();
  if (!UUID_PATTERN.test(id)) {
    return { status: "error", message: "معرّف التكليف غير صالح." };
  }

  const candidate: DelegateStatusInput = {
    assignmentId: id,
    status: text(input.status) as DelegateStatusInput["status"],
    reason: optionalText(input.reason),
  };

  const result = validateDelegateStatusInput(candidate);
  if (!result.ok) {
    return {
      status: "error",
      message: "تحقّق من الحقول المطلوبة.",
      fieldErrors: result.errors as Record<string, string>,
    };
  }

  const value = result.value;
  const { error } = await auth.client.rpc("set_delegate_status", {
    p_assignment_id: value.assignmentId,
    p_status: value.status,
    p_reason: value.reason,
  });

  if (error) return dbError(error);

  revalidatePath("/admin/delegates");
  revalidatePath("/admin");
  return { status: "success", message: "تم تحديث حالة التكليف." };
}
