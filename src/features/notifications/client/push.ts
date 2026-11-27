"use client";

/**
 * اشتراك Push من المتصفح — المرحلة الخامسة (الخطوة E).
 *
 * لا يُطلب إذن المتصفح إلا من داخل دالة يستدعيها المستخدم صراحةً (زر لاحقاً
 * في الخطوة F) — أبداً عند تحميل الصفحة. إن غاب المفتاح العام أو الدعم أو
 * الإذن تُعاد نتيجة واضحة بدل رمي استثناء.
 *
 * الأسرار (`VAPID_PRIVATE_KEY`) لا تظهر هنا إطلاقاً؛ المتغير العام
 * `NEXT_PUBLIC_VAPID_PUBLIC_KEY` عام بالتصميم.
 *
 * إدارة الاشتراك في قاعدة البيانات تتم عبر إجراءات الخادم الموجودة في D.
 */

import {
  registerPushSubscription,
  revokePushSubscription,
} from "@/features/notifications/server/subscriptions";

export type PushCapability = {
  serviceWorker: boolean;
  pushManager: boolean;
  notifications: boolean;
};

export type PushResult = {
  ok: boolean;
  message?: string;
  endpoint?: string;
};

/** يفحص دعم المتصفح دون طلب أي إذن. */
export function getPushCapability(): PushCapability {
  if (typeof window === "undefined") {
    return { serviceWorker: false, pushManager: false, notifications: false };
  }
  return {
    serviceWorker: "serviceWorker" in navigator,
    pushManager:
      "PushManager" in window &&
      typeof ServiceWorkerRegistration !== "undefined" &&
      "pushManager" in ServiceWorkerRegistration.prototype,
    notifications: "Notification" in window,
  };
}

/** يعيد مفتاح VAPID العام إن كان مُهيَّأً (قيمة عامة ليست سراً). */
export function hasVapidPublicKey(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
}

/** يسجّل Service Worker بالنطاق الجذري، دون أي طلب إذن. */
export async function registerServiceWorker(): Promise<boolean> {
  const capability = getPushCapability();
  if (!capability.serviceWorker) return false;
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    return true;
  } catch {
    return false;
  }
}

function base64UrlToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  // مخزن صريح من نوع ArrayBuffer كي يوافق توقيع BufferSource في المتصفح.
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return bytes;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * ينشئ اشتراك المتصفح ويحفظه عبر إجراء الخادم.
 * يستدعي `Notification.requestPermission()` فقط عند غياب القرار، وداخل
 * استجابة لتفاعل المستخدم (لا عند تحميل الصفحة).
 */
export async function subscribeBrowserPush(
  deviceLabel?: string | null,
): Promise<PushResult> {
  const capability = getPushCapability();
  if (!capability.serviceWorker || !capability.pushManager || !capability.notifications) {
    return { ok: false, message: "هذا المتصفح لا يدعم إشعارات Push." };
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return { ok: false, message: "إشعارات Push غير مُهيَّأة على هذا الخادم." };
  }

  try {
    if (Notification.permission === "denied") {
      return { ok: false, message: "إذن الإشعارات مرفوض في المتصفح." };
    }
    if (Notification.permission === "default") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        return { ok: false, message: "لم يُمنح إذن الإشعارات." };
      }
    }

    const registration = await registerServiceWorker();
    if (!registration) {
      return { ok: false, message: "تعذّر تسجيل عامل الخدمة." };
    }
    const active = await navigator.serviceWorker.ready;
    const existing = await active.pushManager.getSubscription();
    const subscription =
      existing ??
      (await active.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToUint8Array(publicKey),
      }));

    const p256dh = subscription.getKey("p256dh");
    const auth = subscription.getKey("auth");
    if (!p256dh || !auth) {
      return { ok: false, message: "بيانات الاشتراك غير مكتملة." };
    }

    const saved = await registerPushSubscription({
      endpoint: subscription.endpoint,
      p256dh: arrayBufferToBase64Url(p256dh),
      auth: arrayBufferToBase64Url(auth),
      deviceLabel: deviceLabel ?? null,
    });
    if (!saved.ok) {
      return { ok: false, message: saved.message ?? "تعذّر حفظ الاشتراك." };
    }
    return { ok: true, endpoint: subscription.endpoint };
  } catch {
    // لا تُسجَّل مفاتيح الاشتراك ولا عنوانه.
    return { ok: false, message: "تعذّر تفعيل Push. حاول مرة أخرى." };
  }
}

/** يلغي اشتراك المتصفح أولاً، ثم يعلّم اشتراك الخادم (بلا حذف صف). */
export async function unsubscribeBrowserPush(
  endpoint: string,
): Promise<PushResult> {
  try {
    const registration = await navigator.serviceWorker?.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription && subscription.endpoint === endpoint) {
      await subscription.unsubscribe();
    }
    const revoked = await revokePushSubscription({ endpoint });
    if (!revoked.ok) {
      return { ok: false, message: revoked.message ?? "تعذّر إلغاء الاشتراك." };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "تعذّر إلغاء الاشتراك. حاول مرة أخرى." };
  }
}

/** يعيد اشتراك المتصفح الحالي إن وُجد (لا يُرسله إلى أي خادم). */
export async function getBrowserSubscription(): Promise<PushSubscription | null> {
  const capability = getPushCapability();
  if (!capability.serviceWorker || !capability.pushManager) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    return (await registration?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
}
