"use client";

/**
 * Realtime كـ«إشارة تغيّر» فقط — المرحلة الخامسة (الخطوة E).
 *
 * القاعدة الحاكمة: PostgreSQL هو مصدر الحقيقة. عند أي إشارة يُعاد جلب
 * الإشعارات من الخادم تحت RLS؛ لا تُقرأ محتويات الإشعار من قناة Realtime،
 * ولا تُستخدم فلاتر العميل كحد أمني (الحد هو RLS على `notification_recipients`).
 *
 * قناة واحدة لكل مستخدم، ويُعاد استخدامها عند إعادة Render، وتُنظَّف عند
 * إزالة آخر مستمع (Unmount أو تغيير المستخدم). عند انقطاع الاتصال تُطلق
 * إشارة «إعادة جلب» أيضاً.
 */

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type ChangeHandler = () => void;

type ChannelEntry = {
  client: SupabaseClient;
  channel: RealtimeChannel;
  handlers: Set<ChangeHandler>;
};

const channels = new Map<string, ChannelEntry>();

/** يبدأ أو يعيد استخدام اشتراك آمن، ويعيد دالة تنظيف. */
export function subscribeToNotificationChanges(
  userId: string,
  onChange: ChangeHandler,
): () => void {
  if (!userId) return () => {};

  let entry = channels.get(userId);
  if (!entry) {
    const client = createClient();
    if (!client) return () => {};

    const notify = () => {
      channels.get(userId)?.handlers.forEach((handler) => handler());
    };

    const channel = client
      .channel(`notification-recipients:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notification_recipients",
          // تقييد إضافي للراحة؛ الحد الأمني الحقيقي هو RLS.
          filter: `user_id=eq.${userId}`,
        },
        notify,
      )
      .subscribe((status) => {
        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          notify();
        }
      });

    entry = { client, channel, handlers: new Set() };
    channels.set(userId, entry);
  }

  entry.handlers.add(onChange);
  return () => {
    const current = channels.get(userId);
    if (!current) return;
    current.handlers.delete(onChange);
    if (current.handlers.size === 0) {
      void current.client.removeChannel(current.channel);
      channels.delete(userId);
    }
  };
}

/** يقطع كل القنوات (عند تسجيل الخروج مثلاً). */
export function unsubscribeAllNotificationChanges(): void {
  for (const [userId, entry] of channels) {
    void entry.client.removeChannel(entry.channel);
    channels.delete(userId);
  }
}
