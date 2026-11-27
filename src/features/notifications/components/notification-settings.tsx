"use client";

/**
 * إعدادات الإشعارات — المرحلة الخامسة (الخطوة F).
 *
 * القاعدة: لا ادعاء بأن Push مُفعّل. الحالة تُشتق من ثلاثة مصادر حقيقية:
 * دعم المتصفح + إذن `Notification` + وجود المفتاح العام، ثم من اشتراك فعلي
 * محفوظ في قاعدة البيانات. عند غياب أي عنصر يظهر زر معطّل وتفسير صريح،
 * بينما تبقى الإشعارات داخل التطبيق قابلة للتحكم بشكل كامل.
 */

import { useEffect, useState } from "react";
import { BellRing, MonitorSmartphone } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/lib/format";
import {
  getBrowserSubscription,
  getPushCapability,
  hasVapidPublicKey,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
  type PushCapability,
} from "../client/push";
import {
  setNotificationPreference,
} from "../server/preferences";
import {
  isPushSubscriptionActive,
  listPushSubscriptionDevices,
} from "../server/subscriptions";
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
  type NotificationPreferences,
  type PushSubscriptionDevice,
} from "../types";

export interface NotificationSettingsProps {
  initialPreferences: NotificationPreferences;
  initialDevices: PushSubscriptionDevice[];
}

export function NotificationSettings({
  initialPreferences,
  initialDevices,
}: NotificationSettingsProps) {
  const { toast } = useToast();
  const [preferences, setPreferences] = useState(initialPreferences);
  const [devices, setDevices] = useState(initialDevices);
  const [capability, setCapability] = useState<PushCapability>({
    serviceWorker: false,
    pushManager: false,
    notifications: false,
  });
  const [permission, setPermission] = useState<NotificationPermission | "unknown">("unknown");
  const [vapidConfigured, setVapidConfigured] = useState(false);
  const [currentDeviceActive, setCurrentDeviceActive] = useState(false);
  const [busyType, setBusyType] = useState<string | null>(null);

  const refreshDeviceState = async () => {
    const browser = await getBrowserSubscription();
    // الاشتراك في المتصفح وحده لا يكفي؛ يجب أن يكون الصف نشطاً في قاعدة البيانات أيضاً.
    const [activeInDb, stored] = await Promise.all([
      browser ? isPushSubscriptionActive(browser.endpoint) : Promise.resolve(false),
      listPushSubscriptionDevices(),
    ]);
    setCurrentDeviceActive(Boolean(browser) && activeInDb);
    setDevices(stored);
    return browser;
  };

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      // لا setState متزامن داخل جسمEffect: ننتظر دورة microtask أولاً.
      await Promise.resolve();
      const nextCapability = getPushCapability();
      const nextVapid = hasVapidPublicKey();
      const nextPermission =
        typeof Notification !== "undefined" ? Notification.permission : "unknown";
      const browser = await getBrowserSubscription();
      const [activeInDb, stored] = await Promise.all([
        browser ? isPushSubscriptionActive(browser.endpoint) : Promise.resolve(false),
        listPushSubscriptionDevices(),
      ]);
      if (!active) return;
      setCapability(nextCapability);
      setVapidConfigured(nextVapid);
      setPermission(nextPermission);
      setCurrentDeviceActive(Boolean(browser) && activeInDb);
      setDevices(stored);
    };
    void initialize().catch(() => {
      if (active) {
        toast({ title: "تعذّر تحميل حالة الإشعارات", tone: "danger" });
      }
    });
    return () => {
      active = false;
    };
  }, [toast]);

  const browserSupported =
    capability.serviceWorker && capability.pushManager && capability.notifications;
  const pushConfigured = browserSupported && vapidConfigured && permission !== "denied";
  const permissionNeeded = browserSupported && vapidConfigured && permission === "default";

  function pushReason(): string | null {
    if (!browserSupported) return "هذا المتصفح لا يدعم إشعارات Push أو عامل الخدمة.";
    if (!vapidConfigured) return "مفتاح VAPID العام غير مُهيَّأ على هذا الخادم، لذا لا يمكن تفعيل Push.";
    if (permission === "denied") return "إذن الإشعارات مرفوض في هذا المتصفح؛ يجب تغييره من إعدادات المتصفح.";
    return null;
  }

  async function toggle(type: (typeof NOTIFICATION_TYPES)[number], channel: "inApp" | "push") {
    const current = preferences[type];
    if (channel === "push" && !pushConfigured) return;

    const next = {
      ...current,
      [channel === "inApp" ? "inAppEnabled" : "pushEnabled"]:
        channel === "inApp" ? !current.inAppEnabled : !current.pushEnabled,
    };
    setBusyType(`${type}-${channel}`);
    try {
      const result = await setNotificationPreference({
        notificationType: type,
        inAppEnabled: next.inAppEnabled,
        pushEnabled: next.pushEnabled,
      });
      if (!result.ok) {
        toast({ title: result.message ?? "تعذّر حفظ التفضيل.", tone: "danger" });
        return;
      }
      setPreferences((currentPrefs) => ({ ...currentPrefs, [type]: next }));
    } catch {
      toast({ title: "تعذّر حفظ التفضيل. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setBusyType(null);
    }
  }

  async function enablePush() {
    if (!pushConfigured) return;
    setBusyType("push-enable");
    try {
      const result = await subscribeBrowserPush("هذا الجهاز");
      if (!result.ok) {
        toast({ title: result.message ?? "تعذّر تفعيل Push.", tone: "danger" });
        return;
      }
      if (typeof Notification !== "undefined") setPermission(Notification.permission);
      await refreshDeviceState();
      toast({ title: "تم تسجيل هذا الجهاز لإشعارات Push", tone: "success" });
    } catch {
      toast({ title: "تعذّر تفعيل Push. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setBusyType(null);
    }
  }

  async function disableThisDevice() {
    setBusyType("push-disable");
    try {
      const browser = await getBrowserSubscription();
      if (!browser) {
        toast({ title: "لا يوجد اشتراك Push على هذا الجهاز.", tone: "info" });
        return;
      }
      // الإلغاء الناعم يحفظ سجل الجهاز ويُحدّث revoked_at على الخادم أيضاً.
      const result = await unsubscribeBrowserPush(browser.endpoint);
      await refreshDeviceState();
      if (!result.ok) {
        toast({ title: result.message ?? "تعذّر إلغاء الاشتراك على الخادم.", tone: "danger" });
        return;
      }
      toast({ title: "تم إلغاء اشتراك هذا الجهاز", tone: "success" });
    } catch {
      toast({ title: "تعذّر إلغاء اشتراك هذا الجهاز. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setBusyType(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Alert tone="info" title="الإشعارات داخل التطبيق">
        الإشعارات الداخلية تعمل دون Push. إذن المتصفح ومفتاح VAPID يلزمَان فقط لإشعارات Push
        الخارجية، ولم يُفعّلا تلقائياً.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle level={2}>تفضيلات الإشعارات</CardTitle>
          <CardDescription>
            اختر ما يصلك من إشعارات داخلية، وما يُسمح بإرساله عبر Push إن كان مُتاحاً.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {NOTIFICATION_TYPES.map((type) => {
            const value = preferences[type];
            return (
              <div
                key={type}
                className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-foreground">
                    {NOTIFICATION_TYPE_LABELS[type]}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    الغياب من السجلات يعني: داخل التطبيق مُفعّل، وPush مُعطَّل.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-5">
                  <Checkbox
                    label="داخل التطبيق"
                    checked={value.inAppEnabled}
                    disabled={busyType !== null}
                    onChange={() => void toggle(type, "inApp")}
                  />
                  <Checkbox
                    label="Push (إن كانت مُهيَّأة)"
                    checked={value.pushEnabled && pushConfigured}
                    disabled={!pushConfigured || busyType !== null}
                    onChange={() => void toggle(type, "push")}
                  />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle level={2}>إشعارات Push على الأجهزة</CardTitle>
          <CardDescription>
            تُعرض الأجهزة المسجّلة ببيانات غير حساسة فقط؛ لا يُعرض عنوان الاشتراك ولا مفاتيحه.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={pushConfigured ? "success" : "warning"} withIcon={false}>
              {pushConfigured ? "Push متاح تقنياً" : "Push غير متاح"}
            </StatusBadge>
            <StatusBadge tone={currentDeviceActive ? "success" : "neutral"} withIcon={false}>
              {currentDeviceActive ? "هذا الجهاز مُشترَك" : "هذا الجهاز غير مُشترَك"}
            </StatusBadge>
            {permission !== "unknown" && (
              <StatusBadge tone="neutral" withIcon={false}>
                إذن المتصفح: {permission === "granted" ? "ممنوح" : permission === "denied" ? "مرفوض" : "لم يُطلب"}
              </StatusBadge>
            )}
          </div>

          {pushReason() && <Alert tone="warning" title="لماذا يبدو زر Push معطّلاً؟">{pushReason()}</Alert>}
          {permissionNeeded && (
            <Alert tone="info" title="متى يُطلب إذن المتصفح؟">
              سيطلب المتصفح إذن الإشعارات عند الضغط على الزر فقط، وليس عند فتح الصفحة.
            </Alert>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<BellRing />}
              onClick={() => void enablePush()}
              disabled={!pushConfigured || currentDeviceActive || busyType !== null}
              loading={busyType === "push-enable"}
            >
              تفعيل Push على هذا الجهاز
            </Button>
            <Button
              variant="outline"
              icon={<MonitorSmartphone />}
              onClick={() => void disableThisDevice()}
              disabled={!currentDeviceActive || busyType !== null}
              loading={busyType === "push-disable"}
            >
              إلغاء اشتراك هذا الجهاز
            </Button>
          </div>

          {devices.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد أجهزة مسجّلة لهذا الحساب.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-[var(--radius-control)] border border-border">
              {devices.map((device) => (
                <li key={device.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <p className="text-sm font-medium text-foreground">
                      {device.deviceLabel ?? "جهاز بدون اسم"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      سُجّل في {formatDate(device.createdAt)}
                    </p>
                  </div>
                  <StatusBadge tone={device.revokedAt ? "neutral" : "success"} withIcon={false}>
                    {device.revokedAt ? "مُلغى" : "نشط"}
                  </StatusBadge>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            لا يمكن إلغاء أجهزة أخرى من هنا لأن عنوان اشتراكها لا يُعرض في الواجهة؛
            الإلغاء يتم من الجهاز نفسه.
          </p>
        </CardContent>
      </Card>

      <Alert tone="info" title="القراءة والتحديث المباشر">
        تغيير التفضيلات يُحفظ في قاعدة البيانات تحت سياسات الوصول، وتحديث القوائم يعتمد على
        إشارة Realtime إن كانت مُفعّلة على المشروع.
      </Alert>
    </div>
  );
}
