"use server";

/**
 * معالجة أحداث المحتوى — المرحلة الخامسة (الخطوة D).
 *
 * المبدأ: قاعدة البيانات (ترحيل 023) هي مصدر الحقيقة:
 * - Triggers تُدرج حدثاً خاماً في `notification_events` عند الإنشاء/النشر/
 *   التعديل الجوهري فقط، وتتجاهل الإلغاء والأرشفة والتعديل غير الجوهري.
 * - `notification_create_from_event(p_event)` تتحقق من الجلسة والصلاحية
 *   والنطاق، تحلّ الجمهور والتفضيلات، وتُدرج الإشعار/المستلمين/مهام Outbox
 *   ذرياً مع منع تكرار مدفوع بقيود فريدة.
 *
 * دور هذا الملف هو الوصل فقط: نقرأ أحداث المصدر المعلّقة بجلسة المستخدم
 * (وليس بدور خادم موثوق) ونستدعي الدالة الحالية لكل حدث. لا RPC جديد، لا
 * صلاحيات جديدة، لا إنشاء مستلمين في التطبيق، ولا إرسال Push هنا (الخطوة E).
 *
 * فشل الإشعار لا يُفشل عملية المحتوى التي نجحت بالفعل؛ يُسجَّل تحذير مختصر
 * على الخادم ويُعاد تقرير بعدد الأحداث المعالجة/الفاشلة.
 */

import { getCurrentUser } from "@/lib/auth";
import { getAcademicClient } from "@/lib/data/academic";
import type { NotificationSourceType } from "@/types/database";
import type { NotificationDispatchResult } from "../types";

/** لا تُطبع رسائل الخطأ الطويلة في السجلات. */
function shortMessage(message: string): string {
  return message.length > 180 ? `${message.slice(0, 180)}…` : message;
}

/**
 * يعالج كل الأحداث المعلّقة لمصدر محتوى واحد بجلسة المستخدم الحالية.
 * آمن للاستدعاء من إجراءات المحتوى بعد نجاح الكتابة فقط.
 */
export async function dispatchNotificationEvents(
  sourceType: NotificationSourceType,
  sourceId: string,
): Promise<NotificationDispatchResult> {
  const empty: NotificationDispatchResult = { processed: 0, failed: 0 };

  // هذا الملف مُصدَّر كـServer Action قابل للاستدعاء مباشرة؛ نتحقق من الجلسة
  // هنا كطبقة دفاع إضافية قبل الاعتماد على RLS في RPC وقاعدة البيانات.
  const user = await getCurrentUser();
  if (!user) return empty;

  try {
    const client = await getAcademicClient();
    if (!client) return empty;

    const events = await client
      .from("notification_events")
      .select("id")
      .eq("source_type", sourceType)
      .eq("source_id", sourceId)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (events.error) {
      console.error(
        `[notifications] تعذّر قراءة أحداث ${sourceType}: ${shortMessage(events.error.message)}`,
      );
      return empty;
    }
    if (!events.data || events.data.length === 0) return empty;

    let processed = 0;
    let failed = 0;
    for (const event of events.data) {
      // idempotency مفروضة في قاعدة البيانات: إعادة الاستدعاء لا تُنشئ تكراراً.
      const result = await client.rpc("notification_create_from_event", {
        p_event: event.id,
      });
      if (result.error) {
        console.error(
          `[notifications] تعذّر معالجة الحدث ${event.id}: ${shortMessage(result.error.message)}`,
        );
        failed += 1;
      } else {
        processed += 1;
      }
    }
    return { processed, failed };
  } catch {
    // لا يُبلَّغ عن الخطأ للمستخدم ولا يُفشل عملية المحتوى.
    console.error("[notifications] خطأ غير متوقع أثناء معالجة أحداث المحتوى.");
    return empty;
  }
}
