"use server";

/**
 * إدارة اشتراكات Push — المرحلة الخامسة (الخطوة D).
 *
 * التسجيل والإلغاء فقط؛ الإرسال الفعلي وService Worker وVAPID مؤجلة للخطوة E.
 * لا يوجد DELETE على `push_subscriptions` في قاعدة البيانات، لذا الإلغاء
 * يتم بملء `revoked_at` (قابل للرجوع إليه ويحفظ سجل الجهاز).
 *
 * أسرار الاشتراك (`p256dh` و`auth`) تُرسل إلى الخادم للتخزين فقط: لا تُعرض،
 * لا تُعاد في أي نتيجة، ولا تُكتب في السجلات. معرّف المستخدم من الجلسة.
 */

import { getCurrentUser } from "@/lib/auth";
import { getAcademicClient } from "@/lib/data/academic";
import type {
  PushSubscriptionDevice,
  SubscriptionMutationResult,
} from "../types";

interface SubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  deviceLabel?: string | null;
}

/**Endpoint الخاص بـWeb Push دائماً HTTPS؛ لا نقبل مخططات أخرى. */
function validEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 1 || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    return false;
  }
}

function validLength(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length >= 1 && value.length <= max;
}

function normalizedLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.trim();
  if (label.length === 0 || label.length > 200) return null;
  return label;
}

/** يسجّل جهازاً للمستخدم الحالي أو يُحدّث اشتراكه الموجود (بلا حذف). */
export async function registerPushSubscription(
  input: SubscriptionInput,
): Promise<SubscriptionMutationResult> {
  if (!input || !validEndpoint(input.endpoint)) {
    return { ok: false, message: "عنوان الاشتراك غير صالح." };
  }
  if (!validLength(input.p256dh, 512) || !validLength(input.auth, 256)) {
    return { ok: false, message: "مفاتيح الاشتراك غير صالحة." };
  }

  const client = await getAcademicClient();
  if (!client) return { ok: false, message: "خدمة البيانات غير مهيأة على هذا الخادم." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "الجلسة غير صالحة. سجّل الدخول من جديد." };

  const { error } = await client.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      device_label: normalizedLabel(input.deviceLabel),
      revoked_at: null,
    },
    { onConflict: "user_id,endpoint" },
  );

  if (error) {
    // لا تُسجَّل قيمة endpoint ولا المفاتيح — رمز الخطأ فقط.
    console.error(`[notifications] تعذّر حفظ الاشتراك: ${error.code ?? "خطأ غير معروف"}`);
    return { ok: false, message: "تعذّر حفظ الاشتراك. حاول مرة أخرى." };
  }
  return { ok: true };
}

/** يلغي اشتراك جهاز المستخدم الحالي بتوقيع `revoked_at` (لا حذف نهائي). */
export async function revokePushSubscription(input: {
  endpoint: string;
}): Promise<SubscriptionMutationResult> {
  if (!input || !validEndpoint(input.endpoint)) {
    return { ok: false, message: "عنوان الاشتراك غير صالح." };
  }

  const client = await getAcademicClient();
  if (!client) return { ok: false, message: "خدمة البيانات غير مهيأة على هذا الخادم." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "الجلسة غير صالحة. سجّل الدخول من جديد." };

  const { error } = await client
    .from("push_subscriptions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .eq("endpoint", input.endpoint)
    .is("revoked_at", null);

  if (error) {
    console.error(`[notifications] تعذّر إلغاء الاشتراك: ${error.code ?? "خطأ غير معروف"}`);
    return { ok: false, message: "تعذّر إلغاء الاشتراك. حاول مرة أخرى." };
  }
  return { ok: true };
}

/** يعيد أجهزة المستخدم ببيانات غير حساسة فقط (لا endpoint ولا مفاتيح). */
export async function listPushSubscriptionDevices(): Promise<PushSubscriptionDevice[]> {
  const client = await getAcademicClient();
  if (!client) return [];
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await client
    .from("push_subscriptions")
    .select("id, device_label, created_at, revoked_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(`[notifications] تعذّر قراءة الأجهزة: ${error.code ?? "خطأ غير معروف"}`);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    deviceLabel: row.device_label,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
  }));
}

/**
 * يتحقق من أن اشتراك هذا الجهاز ما زال نشطاً في قاعدة البيانات.
 * يُستخدم لإظهار حالة صادقة في الواجهة دون إرسال عنوان الاشتراك إلى المتصفح
 * أو عرضه؛ المعرّف من الجلسة والقرار النهائي لـRLS.
 */
export async function isPushSubscriptionActive(endpoint: string): Promise<boolean> {
  if (!validEndpoint(endpoint)) return false;
  const client = await getAcademicClient();
  if (!client) return false;
  const user = await getCurrentUser();
  if (!user) return false;

  const { data, error } = await client
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .eq("endpoint", endpoint)
    .is("revoked_at", null)
    .limit(1);

  if (error) {
    console.error(`[notifications] تعذّر التحقق من الاشتراك: ${error.code ?? "خطأ غير معروف"}`);
    return false;
  }
  return Boolean(data && data.length > 0);
}
