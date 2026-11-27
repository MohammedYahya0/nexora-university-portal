/**
 * طبقة المصادقة — المرحلة الثانية.
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Route Handlers /
 * Server Actions). تعتمد على `next/headers` عبر `@/lib/supabase/server`،
 * ولا يجوز استيرادها في مكوّن عميل.
 *
 * المصادقة تتم عبر **Supabase Auth** حصراً. لا تُخزَّن كلمات المرور في
 * جداول التطبيق، ولا تُطبع أي قيم حساسة في السجلات.
 */

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database, Profile, RoleAssignment, DelegateAssignment } from "@/types/database";
import type { ActiveAssignment, ViewerContext } from "@/lib/permissions";
import { isRoleKey } from "@/lib/permissions";

/** نتيجة عملية موحّدة (نجاح/فشل برسالة عربية). */
export type AuthResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/** يعيد عميلاً مُنمّطاً أو `null` إن لم تُهيّأ متغيرات البيئة. */
async function getTypedClient(): Promise<SupabaseClient<Database> | null> {
  const client = await createClient();
  return client as SupabaseClient<Database> | null;
}

/** يحوّل أخطاء Supabase الشائعة إلى رسائل عربية واضحة. */
function arabicAuthError(message: string | undefined): string {
  const text = (message ?? "").toLowerCase();
  if (text.includes("invalid login credentials")) return "بيانات الدخول غير صحيحة.";
  if (text.includes("email not confirmed")) return "البريد الإلكتروني غير مؤكَّد بعد.";
  if (text.includes("user already registered")) return "هذا البريد مسجَّل مسبقاً.";
  if (text.includes("password should be at least")) return "كلمة المرور قصيرة جداً.";
  if (text.includes("rate limit")) return "محاولات كثيرة. حاول لاحقاً.";
  if (text.includes("email")) return "صيغة البريد الإلكتروني غير صحيحة.";
  return "تعذّر إتمام العملية. حاول مرة أخرى.";
}

/** هل المصادقة مهيأة (متغيرات البيئة موجودة)؟ */
export async function isAuthAvailable(): Promise<boolean> {
  return (await getTypedClient()) !== null;
}

/** المستخدم الحالي من الجلسة، أو `null`. */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await getTypedClient();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}

/** الملف الشخصي للمستخدم الحالي، أو `null`. */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await getTypedClient();
  if (!supabase) return null;
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) return null;
  return data ?? null;
}

/**
 * يبني سياق المشاهد (المستخدم + تكليفاته السارية) للاستخدام في فحص الصلاحيات
 * على الواجهة. القرار النهائي يبقى لـRLS في قاعدة البيانات.
 */
export async function getViewerContext(): Promise<ViewerContext | null> {
  const supabase = await getTypedClient();
  if (!supabase) return null;

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const [rolesRes, roleAssignmentsRes, delegateAssignmentsRes] = await Promise.all([
    supabase.from("roles").select("id, key"),
    supabase.from("role_assignments").select("*").eq("profile_id", user.id),
    supabase.from("delegate_assignments").select("*").eq("profile_id", user.id),
  ]);

  const roleKeyById = new Map<string, string>();
  for (const role of rolesRes.data ?? []) {
    roleKeyById.set(role.id, role.key);
  }

  const toAssignment = (
    row: RoleAssignment | DelegateAssignment,
  ): ActiveAssignment | null => {
    const roleKey = roleKeyById.get(row.role_id);
    if (!roleKey || !isRoleKey(roleKey)) return null;
    return {
      roleKey,
      status: row.status,
      startDate: row.start_date,
      endDate: row.end_date,
      universityId: row.university_id,
      collegeId: row.college_id,
      departmentId: row.department_id,
      majorId: row.major_id,
      levelId: row.level_id,
      cohortId: row.cohort_id,
      sectionId: row.section_id,
    };
  };

  const assignments = (roleAssignmentsRes.data ?? [])
    .map(toAssignment)
    .filter((a): a is ActiveAssignment => a !== null);
  const delegateAssignments = (delegateAssignmentsRes.data ?? [])
    .map(toAssignment)
    .filter((a): a is ActiveAssignment => a !== null);

  return { profileId: user.id, assignments, delegateAssignments };
}

/** تسجيل الدخول بالبريد وكلمة المرور. */
export async function signInWithPassword(input: {
  email: string;
  password: string;
}): Promise<AuthResult<User>> {
  const supabase = await getTypedClient();
  if (!supabase) return { ok: false, error: "المصادقة غير مهيأة على هذا الخادم." };

  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
  if (error || !data.user) {
    return { ok: false, error: arabicAuthError(error?.message) };
  }
  return { ok: true, data: data.user };
}

/**
 * إنشاء حساب جديد. الاسم الكامل يُمرَّر كميتاداتا، ويُنشئ Trigger
 * `handle_new_user` صفاً في `profiles` تلقائياً.
 *
 * `metadata` إضافية اختيارية (مثل طلب الانتساب الأكاديمي المعلّق) تُخزَّن في
 * `auth.users.raw_user_meta_data` ولا تُنشئ أي صفوف في جداول الانتساب — ذلك
 * قرار إداري لاحق (انظر `docs/phase-3/02-database-security-gap-closure.md`).
 */
export async function signUpWithPassword(input: {
  email: string;
  password: string;
  fullName: string;
  metadata?: Record<string, string>;
}): Promise<AuthResult<User>> {
  const supabase = await getTypedClient();
  if (!supabase) return { ok: false, error: "المصادقة غير مهيأة على هذا الخادم." };

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { full_name: input.fullName.trim(), ...(input.metadata ?? {}) },
    },
  });
  if (error) return { ok: false, error: arabicAuthError(error.message) };
  if (!data.user) return { ok: false, error: "تعذّر إنشاء الحساب." };
  return { ok: true, data: data.user };
}

/** إرسال رابط إعادة تعيين كلمة المرور. */
export async function requestPasswordReset(
  email: string,
  redirectTo?: string,
): Promise<AuthResult> {
  const supabase = await getTypedClient();
  if (!supabase) return { ok: false, error: "المصادقة غير مهيأة على هذا الخادم." };

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });
  if (error) return { ok: false, error: arabicAuthError(error.message) };
  return { ok: true, data: undefined };
}

/** تحديث كلمة مرور المستخدم الحالي (بعد رابط الاستعادة). */
export async function updatePassword(newPassword: string): Promise<AuthResult> {
  const supabase = await getTypedClient();
  if (!supabase) return { ok: false, error: "المصادقة غير مهيأة على هذا الخادم." };

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: arabicAuthError(error.message) };
  return { ok: true, data: undefined };
}

/** تسجيل الخروج وإنهاء الجلسة. */
export async function signOut(): Promise<AuthResult> {
  const supabase = await getTypedClient();
  if (!supabase) return { ok: false, error: "المصادقة غير مهيأة على هذا الخادم." };

  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (!error) return { ok: true, data: undefined };

  // فشل إبطال الرمز على الخادم (شبكة/إعدادات) قد يترك الجلسة المحلية صالحة؛
  // ننظّفها محلياً على الأقل حتى لا يُعاد المستخدم إلى لوحة التحكم بعد الخروج.
  console.error("[auth] global sign-out failed; clearing local session", error.message);
  const local = await supabase.auth.signOut({ scope: "local" });
  if (local.error) return { ok: false, error: arabicAuthError(local.error.message) };
  return { ok: true, data: undefined };
}
