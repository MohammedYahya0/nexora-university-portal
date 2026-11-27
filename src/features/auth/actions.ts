"use server";

/**
 * إجراءات المصادقة (Server Actions) — المرحلة الثالثة.
 *
 * ⚠️ قاعدة أمنية: لا نعتمد على الوسيط (`proxy`) وحده. كل إجراء يتحقق بنفسه من
 * المدخلات، والتفويض النهائي يبقى في RLS بقاعدة البيانات.
 *
 * ملاحظة: `redirect()` يرمي استثناءً داخلياً (NEXT_REDIRECT) لإنهاء التنقل،
 * لذلك يُستدعى **خارج** أي `try/catch`.
 */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  getCurrentUser,
  getViewerContext,
  requestPasswordReset,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  updatePassword,
} from "@/lib/auth";
import {
  canAccessArea,
  resolveLandingPath,
  type PortalArea,
} from "@/lib/auth/access";

/** نتيجة إجراء مصادقة — تُعاد إلى مكوّن العميل لعرض الرسالة/أخطاء الحقول. */
export type AuthActionResult =
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "success"; message: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * أصل التطبيق المُعدّاد لرابط الاستعادة: يُفضَّل `NEXT_PUBLIC_SITE_URL` (قيمة نشر
 * موثوقة) على ترويسة Origin القادمة من الطلب، مع تجاهل القيم غير الصالحة.
 */
function resolveAppOrigin(headerOrigin: string | null): string | undefined {
  for (const candidate of [process.env.NEXT_PUBLIC_SITE_URL, headerOrigin]) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "http:" || url.protocol === "https:") return url.origin;
    } catch {
      // قيمة غير صالحة؛ نجرّب المرشح التالي.
    }
  }
  return undefined;
}

/** بادئات المسارات المحمية التي يضعها الوسيط في `redirectTo`. */
const REDIRECT_PREFIXES = [
  "/admin",
  "/delegate",
  "/student",
  "/notifications",
  "/settings/notifications",
] as const;

/**
 * يقبل فقط مساراً داخلياً آمناً من نفس الموقع؛ يرفض الروابط الخارجية والمسارات
 * التي تبدأ بـ`//` والشرطة المائلة العكسية وأحرف التحكم (منع إعادة التوجيه المفتوحة).
 */
function safeInternalPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.includes("\\") || /[\u0000-\u001F\u007F]/.test(value)) return null;
  const allowed = REDIRECT_PREFIXES.some(
    (prefix) => value === prefix || value.startsWith(`${prefix}/`),
  );
  return allowed ? value : null;
}

/** المساحة التي يتطلبها المسار، أو `null` للصفحات المتاحة لكل مسجَّل دخوله. */
function requiredArea(path: string): PortalArea | null {
  if (path === "/admin" || path.startsWith("/admin/")) return "admin";
  if (path === "/delegate" || path.startsWith("/delegate/")) return "delegate";
  if (path === "/student" || path.startsWith("/student/")) return "student";
  return null;
}

/* ============================ تسجيل الدخول ============================ */

export async function signInAction(input: {
  email: string;
  password: string;
  redirectTo?: string | null;
}): Promise<AuthActionResult> {
  const email = (input.email ?? "").trim();
  const password = input.password ?? "";

  const fieldErrors: Record<string, string> = {};
  if (!email) fieldErrors.email = "الرجاء إدخال البريد الإلكتروني.";
  else if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "صيغة البريد الإلكتروني غير صحيحة.";
  if (!password) fieldErrors.password = "الرجاء إدخال كلمة المرور.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "تحقق من الحقول المطلوبة.", fieldErrors };
  }

  const result = await signInWithPassword({ email, password });
  if (!result.ok) return { status: "error", message: result.error };

  const context = await getViewerContext();
  const requested = safeInternalPath(input.redirectTo);
  const area = requested ? requiredArea(requested) : null;
  // لا نُعيد المستخدم إلى مسار لا يملكه، وإلا أعاده الوسيط إلى الدخول في حلقة.
  const destination =
    requested && (!area || canAccessArea(context, area))
      ? requested
      : resolveLandingPath(context);
  redirect(destination);
}

/* ============================ إنشاء حساب ============================ */

/**
 * إنشاء حساب طالب.
 *
 * قرار مؤقت آمن: لا يُنشأ صف في `students` ولا انتساب أكاديمي تلقائياً، لأن
 * ذلك يتطلب صلاحية `students.enrollment.manage` (قرار إداري/أكاديمي غير معتمد
 * بعد). تُخزَّن بيانات الانتساب المطلوبة كميتاداتا «معلّقة» ليعتمدها المسؤول.
 */
export async function signUpAction(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  universityId?: string;
  collegeId?: string;
  majorId?: string;
  levelId?: string;
  cohortId?: string;
}): Promise<AuthActionResult> {
  const fullName = (input.fullName ?? "").trim();
  const email = (input.email ?? "").trim();
  const password = input.password ?? "";
  const confirmPassword = input.confirmPassword ?? "";

  const fieldErrors: Record<string, string> = {};
  if (!fullName) fieldErrors.fullName = "الرجاء إدخال الاسم الكامل.";
  else if (fullName.split(/\s+/).length < 2)
    fieldErrors.fullName = "أدخل الاسم الأول واسم العائلة على الأقل.";
  if (!email) fieldErrors.email = "الرجاء إدخال البريد الإلكتروني.";
  else if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "صيغة البريد الإلكتروني غير صحيحة.";
  if (!password) fieldErrors.password = "الرجاء إدخال كلمة المرور.";
  else if (password.length < 8) fieldErrors.password = "كلمة المرور يجب ألا تقل عن 8 أحرف.";
  if (confirmPassword !== password) fieldErrors.confirmPassword = "كلمتا المرور غير متطابقتين.";
  if (!input.universityId) fieldErrors.universityId = "اختر الجامعة.";
  if (!input.collegeId) fieldErrors.collegeId = "اختر الكلية.";
  if (!input.majorId) fieldErrors.majorId = "اختر التخصص.";
  if (!input.levelId) fieldErrors.levelId = "اختر المستوى الدراسي.";
  if (!input.cohortId) fieldErrors.cohortId = "اختر الدفعة.";

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "تحقق من الحقول المطلوبة.", fieldErrors };
  }

  const result = await signUpWithPassword({
    email,
    password,
    fullName,
    metadata: {
      requested_university_id: input.universityId ?? "",
      requested_college_id: input.collegeId ?? "",
      requested_major_id: input.majorId ?? "",
      requested_level_id: input.levelId ?? "",
      requested_cohort_id: input.cohortId ?? "",
    },
  });
  if (!result.ok) return { status: "error", message: result.error };

  // إن كان تأكيد البريد معطّلاً فستكون هناك جلسة مباشرة → توجيه لصفحة الهبوط.
  const user = await getCurrentUser();
  if (user) {
    const context = await getViewerContext();
    redirect(resolveLandingPath(context));
  }

  return {
    status: "success",
    message: "تم إنشاء الحساب. يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.",
  };
}

/* ============================ استعادة كلمة المرور ============================ */

export async function forgotPasswordAction(input: {
  email: string;
}): Promise<AuthActionResult> {
  const email = (input.email ?? "").trim();
  if (!email) {
    return {
      status: "error",
      message: "الرجاء إدخال البريد الإلكتروني.",
      fieldErrors: { email: "الرجاء إدخال البريد الإلكتروني." },
    };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return {
      status: "error",
      message: "صيغة البريد الإلكتروني غير صحيحة.",
      fieldErrors: { email: "صيغة البريد الإلكتروني غير صحيحة." },
    };
  }

  const requestHeaders = await headers();
  const origin = resolveAppOrigin(requestHeaders.get("origin"));
  const redirectTo = origin ? `${origin}/update-password` : undefined;

  const reset = await requestPasswordReset(email, redirectTo);
  if (!reset.ok) {
    // رسالة عامة: لا نكشف سبب الفشل ولا ما إذا كان البريد مسجّلاً (منع حصر الحسابات).
    console.error("[auth] password reset request failed", reset.error);
    return {
      status: "error",
      message: "تعذّر إرسال رابط الاستعادة حالياً. حاول لاحقاً.",
    };
  }

  // لا نكشف ما إذا كان البريد مسجّلاً أم لا (منع حصر الحسابات).
  return {
    status: "success",
    message: "إن كان البريد مسجّلاً فسيصلك رابط إعادة التعيين على بريدك الإلكتروني.",
  };
}

/* ============================ إعادة تعيين كلمة المرور ============================ */

/**
 * استكمال رابط الاستعادة: يحدّث كلمة المرور داخل جلسة الاستعادة نفسها، ثم
 * يُنهي الجلسة حتى لا تبقى صلاحية الاستعادة مفتوحة بعد التغيير.
 *
 * لا يتحقق هذا الإجراء من دور أو صلاحية إضافية عن قصد: رابط الاستعادة الصادر
 * عن Supabase هو التفويض، Supabase يتحقق من صلاحيته، ولا توجد هنا كتابة على
 * جداول التطبيق.
 */
export async function updatePasswordAction(input: {
  password: string;
  confirmPassword: string;
}): Promise<AuthActionResult> {
  const password = input.password ?? "";
  const confirmPassword = input.confirmPassword ?? "";

  const fieldErrors: Record<string, string> = {};
  if (!password) fieldErrors.password = "الرجاء إدخال كلمة المرور.";
  else if (password.length < 8) fieldErrors.password = "كلمة المرور يجب ألا تقل عن 8 أحرف.";
  if (confirmPassword !== password) fieldErrors.confirmPassword = "كلمتا المرور غير متطابقتين.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "تحقق من الحقول المطلوبة.", fieldErrors };
  }

  const result = await updatePassword(password);
  if (!result.ok) return { status: "error", message: result.error };

  const signedOut = await signOut();
  if (!signedOut.ok) {
    // كلمة المرور تغيّرت فعلاً؛ نُبقي رسالة النجاح لكن نسجّل فشل إنهاء الجلسة.
    console.error("[auth] sign-out after password update failed", signedOut.error);
  }

  return {
    status: "success",
    message: "تم تحديث كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.",
  };
}

/* ============================ تسجيل الخروج ============================ */

export async function signOutAction(): Promise<void> {
  const result = await signOut();
  if (!result.ok) console.error("[auth] sign-out failed", result.error);
  revalidatePath("/", "layout");
  redirect("/login");
}
