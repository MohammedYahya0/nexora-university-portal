"use server";

/**
 * تفضيلات الإشعارات — المرحلة الخامسة (الخطوة D).
 *
 * القاعدة: لا صفوف تلقائية؛ غياب الصف يعني in_app = true و push = false.
 * لذلك القراءة تُعاد بملء القيم الافتراضية لكل الأنواع الخمسة دون إنشاء صفوف،
 * والكتابة تستخدم upsert بمفتاح (user_id, notification_type).
 * معرّف المستخدم يُؤخذ من الجلسة دائماً ولا يُقبل من العميل؛ RLS يقيد القراءة
 * والكتابة بـ`user_id = auth.uid()`.
 */

import { getCurrentUser } from "@/lib/auth";
import { getAcademicClient } from "@/lib/data/academic";
import type { NotificationType } from "@/types/database";
import {
  NOTIFICATION_TYPES,
  type NotificationPreferences,
  type PreferenceMutationResult,
} from "../types";

function defaultPreferences(): NotificationPreferences {
  const base = { inAppEnabled: true, pushEnabled: false };
  return {
    announcement: { ...base },
    schedule: { ...base },
    lecture_resource: { ...base },
    exam: { ...base },
    administrative: { ...base },
  };
}

/** يقرأ تفضيلات المستخدم الحالي مع القيم الافتراضية للأنواع غير المخزّنة. */
export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const result = defaultPreferences();
  const client = await getAcademicClient();
  if (!client) return result;
  const user = await getCurrentUser();
  if (!user) return result;

  const { data, error } = await client
    .from("notification_preferences")
    .select("notification_type, in_app_enabled, push_enabled")
    .eq("user_id", user.id);

  if (error) {
    console.error(`[notifications] تعذّر قراءة التفضيلات: ${error.code ?? "خطأ غير معروف"}`);
    return result;
  }
  for (const row of data ?? []) {
    if (!NOTIFICATION_TYPES.includes(row.notification_type)) continue;
    result[row.notification_type] = {
      inAppEnabled: row.in_app_enabled,
      pushEnabled: row.push_enabled,
    };
  }
  return result;
}

/** يحفظ تفضيل نوع واحد للمستخدم الحالي (إنشاء أو تحديث). */
export async function setNotificationPreference(input: {
  notificationType: NotificationType;
  inAppEnabled: boolean;
  pushEnabled: boolean;
}): Promise<PreferenceMutationResult> {
  const type = input?.notificationType;
  if (!type || !NOTIFICATION_TYPES.includes(type)) {
    return { ok: false, message: "نوع الإشعار غير صالح." };
  }
  if (typeof input.inAppEnabled !== "boolean" || typeof input.pushEnabled !== "boolean") {
    return { ok: false, message: "قيم التفضيل غير صالحة." };
  }

  const client = await getAcademicClient();
  if (!client) return { ok: false, message: "خدمة البيانات غير مهيأة على هذا الخادم." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "الجلسة غير صالحة. سجّل الدخول من جديد." };

  const { error } = await client.from("notification_preferences").upsert(
    {
      user_id: user.id,
      notification_type: type,
      in_app_enabled: input.inAppEnabled,
      push_enabled: input.pushEnabled,
    },
    { onConflict: "user_id,notification_type" },
  );

  if (error) {
    console.error(`[notifications] تعذّر حفظ التفضيل: ${error.code ?? "خطأ غير معروف"}`);
    return { ok: false, message: "تعذّر حفظ التفضيل. حاول مرة أخرى." };
  }
  return { ok: true };
}
