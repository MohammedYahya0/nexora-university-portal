"use client";

/**
 * مُسجِّل Service Worker غير مرئي — المرحلة الخامسة (الخطوة E).
 *
 * لا يعرض أي واجهة ولا يطلب إذن الإشعارات؛ وظيفته الوحيدة تسجيل `/sw.js`
 * بالنطاق الجذري مرة واحدة عند تحميل التطبيق، حتى تعمل نقرات الإشعارات
 * والاشتراكات السابقة. طلب الإذن يبقى صراحةً في واجهة الخطوة F.
 */

import { useEffect } from "react";
import { registerServiceWorker } from "@/features/notifications/client/push";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    void registerServiceWorker();
  }, []);
  return null;
}
