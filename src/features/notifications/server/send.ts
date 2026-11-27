import "server-only";

import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

/**
 * إرسال Push من الخادم — المرحلة الخامسة (الخطوة E).
 *
 * قاعدة البيانات هي مصدر الحقيقة؛ هذا الملف يعالج مهام `notification_outbox`
 * فقط، ولا ينشئ إشعارات ولا مستلمين. الإشعار الداخلي يعمل مستقلاً عن Push.
 *
 * مبادئ حاكمة:
 * - العميل هنا خادمي وموثوق (Service Role) لأن الـOutbox محجوب عن authenticated.
 * - المطالبة (claiming) ذرية عملياً: تُقرأ مرشحة ثم تُحدَّث بشرط `status=pending`
 *   و`locked_at is null`؛ تحديث PostgreSQL يُعيد تقييم الشرط بعد القفل، فلا
 *   يأخذ عاملان نفس المهمة.
 * - `sent` تعني «قبل مزوّد Push بنجاح» وليس `delivered` ولا `read`.
 * - لا تُخزَّن مفاتيح الاشتراك في السجلات، ولا يُعاد أي سر من هذه الوحدة.
 * - لا محاولة للأخطاء الدائمة (اشتراك 404/410)؛ يُلغى الاشتراك بدلاً من ذلك.
 */

type OutboxRow = Database["public"]["Tables"]["notification_outbox"]["Row"];
type OutboxUpdate = Database["public"]["Tables"]["notification_outbox"]["Update"];
type RecipientRow = Database["public"]["Tables"]["notification_recipients"]["Row"];
type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
type SubscriptionRow = Database["public"]["Tables"]["push_subscriptions"]["Row"];
type AttemptOutcome =
  Database["public"]["Tables"]["notification_delivery_attempts"]["Row"]["outcome"];

const MAX_ATTEMPTS = 5;
const HARD_LIMIT = 100;
// أطول من أسوأ دفعة محتملة (100 مهمة × عدة أجهزة × 10 ثوانٍ لكل جهاز)؛
// تقليص هذه المدة أثناء تشغيل عامل حيّ قد يسمح بعامل ثانٍ بإرسال نفس الإشعار.
const LOCK_STALE_MINUTES = 120;
const DEFAULT_PATH = "/notifications";

export type OutboxProcessResult = {
  configured: boolean;
  claimed: number;
  sent: number;
  failed: number;
  cancelled: number;
  transient: number;
};

type VapidDetails = {
  subject: string;
  publicKey: string;
  privateKey: string;
};

function emptyResult(configured = false): OutboxProcessResult {
  return { configured, claimed: 0, sent: 0, failed: 0, cancelled: 0, transient: 0 };
}

/** صيغة زمنية يقبلها PostgREST بلا فاصلة عشرية تُربك مُرشّح `or`. */
function pgTimestamp(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function readVapidDetails(): VapidDetails | null {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!subject || !publicKey || !privateKey) return null;
  if (!subject.startsWith("https:") && !subject.startsWith("mailto:")) return null;
  return { subject, publicKey, privateKey };
}

/** مسار داخلي فقط — تحقق ثانٍ في الخادم حتى لو كان مسار التطبيق قد فُحص عند الإنشاء. */
function safeInternalPath(value: string | null): string {
  if (!value || value.startsWith("//") || value.includes("://") || value.includes("\\")) {
    return DEFAULT_PATH;
  }
  return value.startsWith("/") && value.length <= 512 ? value : DEFAULT_PATH;
}

function classifyError(error: unknown): {
  statusCode: number | null;
  permanent: boolean;
  /** 404/410 فقط تعني اشتراكاً ميتاً؛ 401/403 تعني غالباً إعداد VAPID خاطئاً. */
  revokeSubscription: boolean;
  summary: string;
} {
  if (error instanceof webpush.WebPushError) {
    const status = error.statusCode;
    const permanent =
      status === 400 || status === 401 || status === 403 || status === 404 || status === 410;
    return {
      statusCode: status,
      permanent,
      revokeSubscription: status === 404 || status === 410,
      summary: `push_http_${status}`,
    };
  }
  return {
    statusCode: null,
    permanent: false,
    revokeSubscription: false,
    summary: "push_network_error",
  };
}

/** يعالج دفعة محدودة من مهام Outbox. لا يُستدعى من المتصفح مباشرةً. */
export async function processOutbox(input?: {
  limit?: number;
}): Promise<OutboxProcessResult> {
  const admin = createAdminClient();
  const vapid = readVapidDetails();
  if (!admin || !vapid) return emptyResult(false);

  const requested = Number(input?.limit ?? 20);
  const limit = Number.isFinite(requested)
    ? Math.max(1, Math.min(HARD_LIMIT, Math.trunc(requested)))
    : 20;
  const now = new Date();
  const nowIso = pgTimestamp(now);
  const workerId = `outbox-${process.pid}-${now.getTime()}`;
  const result = emptyResult(true);

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  // استعادة المهام التي تركها عامل متوقف قبل إعادة محاولة جديدة.
  // زيادة attempt_count هنا تمنع إعادة المحاولة إلى ما لا نهاية عند موت العامل،
  // وتُنهي المهمة عند بلوغ الحد الأقصى بدل تركها pending بلا معالجة.
  const staleBefore = pgTimestamp(
    new Date(now.getTime() - LOCK_STALE_MINUTES * 60 * 1000),
  );
  const { data: staleRows, error: staleSelectError } = await admin
    .from("notification_outbox")
    .select("id, attempt_count")
    .eq("status", "processing")
    .lt("locked_at", staleBefore);

  if (staleSelectError) {
    console.error(
      `[notifications] تعذّر استعادة مهام القفل القديم: ${staleSelectError.code ?? "خطأ غير معروف"}`,
    );
  } else {
    for (const stale of staleRows ?? []) {
      // attempt_count هو عدد المحاولات المُنجَزة. مهمة بحالة processing وعدد 4 تعني
      // أن المحاولة الخامسة (رقم 5) طُولبت بالفعل لكن العامل توقّف قبل إنهائها.
      // نزيد العدد هنا لمنع إعادة المحاولة بلا حدّ عند موت عامل متكرّر؛ وعند بلوغ
      // MAX_ATTEMPTS نُنهٍ المهمة فشلاً. ملاحظة: لا يجوز ترك صف pending وعدده 5،
      // لأن مرشّح المطالبة (lte attempt_count, 4) لن يلتقطه مجدداً فيبقى عالقاً.
      const nextAttempt = Math.min(MAX_ATTEMPTS, (stale.attempt_count ?? 0) + 1);
      const exhausted = nextAttempt >= MAX_ATTEMPTS;
      const { data: released, error: releaseError } = await admin
        .from("notification_outbox")
        .update({
          status: exhausted ? "failed" : "pending",
          attempt_count: nextAttempt,
          locked_at: null,
          locked_by: null,
          last_attempt_at: nowIso,
          last_error_code: exhausted ? "attempts_exhausted" : "stale_lock",
        })
        .eq("id", stale.id)
        .eq("status", "processing")
        .lt("locked_at", staleBefore)
        .select("id");
      if (releaseError) {
        console.error(
          `[notifications] تعذّر تحرير مهمة القفل القديم: ${releaseError.code ?? "خطأ غير معروف"}`,
        );
      } else if (released && released.length > 0 && exhausted) {
        console.warn("[notifications] مهمة Outbox استُنفدت بسبب قفل قديم متكرر.");
      }
    }
  }

  const dueFilter = `next_attempt_at.is.null,next_attempt_at.lte.${nowIso}`;

  // أولاً: اختيار مرشحين. ثم تحديث مشروط لضمان مطالبة بلا تكرار تحت التزامن.
  const { data: candidates, error: selectError } = await admin
    .from("notification_outbox")
    .select("id")
    .eq("status", "pending")
    .is("locked_at", null)
    .or(dueFilter)
    .lte("attempt_count", MAX_ATTEMPTS - 1)
    .limit(limit);

  if (selectError || !candidates || candidates.length === 0) return result;

  const { data: claimed, error: claimError } = await admin
    .from("notification_outbox")
    .update({ status: "processing", locked_at: nowIso, locked_by: workerId })
    .in("id", candidates.map((row) => row.id))
    .eq("status", "pending")
    .is("locked_at", null)
    .or(dueFilter)
    .lte("attempt_count", MAX_ATTEMPTS - 1)
    .select();

  if (claimError || !claimed || claimed.length === 0) return result;
  result.claimed = claimed.length;

  const recipientIds = [...new Set(claimed.map((row) => row.recipient_id))];
  const { data: recipients, error: recipientReadError } = await admin
    .from("notification_recipients")
    .select("id, user_id, notification_id, archived_at, in_app_visible")
    .in("id", recipientIds);
  const recipientMap = new Map<string, RecipientRow>(
    (recipients ?? []).map((row) => [row.id, row as RecipientRow]),
  );

  const notificationIds = [
    ...new Set((recipients ?? []).map((row) => row.notification_id)),
  ];
  const { data: notifications, error: notificationReadError } = notificationIds.length
    ? await admin
        .from("notifications")
        .select("id, title, body, action_path")
        .in("id", notificationIds)
    : { data: [], error: null };
  const notificationMap = new Map<string, NotificationRow>(
    (notifications ?? []).map((row) => [row.id, row as NotificationRow]),
  );

  const userIds = [...new Set((recipients ?? []).map((row) => row.user_id))];
  const { data: subscriptions, error: subscriptionReadError } = userIds.length
    ? await admin
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .in("user_id", userIds)
        .is("revoked_at", null)
    : { data: [], error: null };
  const subscriptionsByUser = new Map<string, SubscriptionRow[]>();
  for (const sub of subscriptions ?? []) {
    const list = subscriptionsByUser.get(sub.user_id) ?? [];
    list.push(sub as SubscriptionRow);
    subscriptionsByUser.set(sub.user_id, list);
  }

  // قراءة مصدر الإشعار فشلت مؤقتاً. إكمال الحلقة كما لو أن البيانات غائبة سيُنهٍ
  // كل مهمة كـmissing_source أو no_active_device بلا رجوع، ويفقد الإشارات نهائياً.
  // نُحرّر الأقفال ونُعيد الصفوف إلى pending ليلتقطها تشغيل لاحق، ثم نخرج بلا إتلاف.
  const sourceReadError =
    recipientReadError ?? notificationReadError ?? subscriptionReadError;
  if (sourceReadError) {
    console.error(
      `[notifications] تعذّرت قراءة مصدر الإشعار؛ تأجيل الدفعة: ${sourceReadError.code ?? "خطأ غير معروف"}`,
    );
    const { error: releaseError } = await admin
      .from("notification_outbox")
      .update({ status: "pending", locked_at: null, locked_by: null })
      .in("id", claimed.map((row) => row.id))
      .eq("status", "processing")
      .eq("locked_by", workerId);
    if (releaseError) {
      console.error(
        `[notifications] تعذّر تحرير الدفعة بعد فشل القراءة: ${releaseError.code ?? "خطأ غير معروف"}`,
      );
    }
    // لا نحتسب المطالبات كمعالجة؛ ستُعاد المطالبة في التشغيل القادم.
    return { ...result, claimed: 0 };
  }

  /** يُعيد false إن نقل عاملٌ آخر القفل؛ لا يُسجَّل محاولة في هذه الحالة. */
  const finalize = async (row: OutboxRow, patch: OutboxUpdate): Promise<boolean> => {
    const { data, error } = await admin
      .from("notification_outbox")
      .update({ ...patch, locked_at: null, locked_by: null })
      .eq("id", row.id)
      .eq("status", "processing")
      .eq("locked_by", workerId)
      .select("id");
    if (error) {
      console.error(
        `[notifications] تعذّر إنهاء مهمة Outbox: ${error.code ?? "خطأ غير معروف"}`,
      );
      return false;
    }
    return Boolean(data && data.length > 0);
  };

  const recordAttempt = async (
    outboxId: string,
    attemptNo: number,
    outcome: AttemptOutcome,
    providerStatus: number | null,
    summary: string | null,
  ) => {
    const values: Database["public"]["Tables"]["notification_delivery_attempts"]["Insert"] =
      {
        outbox_id: outboxId,
        attempt_no: attemptNo,
        outcome,
        provider_status: providerStatus,
        error_summary: summary ? summary.slice(0, 120) : null,
      };
    // القيد الفريد (outbox_id, attempt_no) يمنع تكرار المحاولة تحت التزامن.
    await admin
      .from("notification_delivery_attempts")
      .upsert(values, { onConflict: "outbox_id,attempt_no" });
  };

  for (const row of claimed as OutboxRow[]) {
    const attemptNo = row.attempt_count + 1;
    const recipient = recipientMap.get(row.recipient_id);
    const notification = recipient
      ? notificationMap.get(recipient.notification_id)
      : undefined;
    const devices = recipient
      ? (subscriptionsByUser.get(recipient.user_id) ?? [])
      : [];

    if (!recipient || !notification) {
      const finalized = await finalize(row, {
        status: "failed",
        attempt_count: attemptNo,
        last_attempt_at: nowIso,
        last_error_code: "missing_source",
        last_error_summary: null,
      });
      if (!finalized) continue;
      await recordAttempt(row.id, attemptNo, "failed_permanent", null, "missing_source");
      result.failed += 1;
      continue;
    }

    if (recipient.archived_at) {
      const finalized = await finalize(row, {
        status: "cancelled",
        attempt_count: attemptNo,
        last_attempt_at: nowIso,
        last_error_code: "recipient_archived",
        last_error_summary: null,
      });
      if (!finalized) continue;
      await recordAttempt(row.id, attemptNo, "skipped", null, "recipient_archived");
      result.cancelled += 1;
      continue;
    }

    if (devices.length === 0) {
      const finalized = await finalize(row, {
        status: "cancelled",
        attempt_count: attemptNo,
        last_attempt_at: nowIso,
        last_error_code: "no_active_device",
        last_error_summary: null,
      });
      if (!finalized) continue;
      await recordAttempt(row.id, attemptNo, "skipped", null, "no_active_device");
      result.cancelled += 1;
      continue;
    }

    // حمولة غير حساسة؛ لا مفاتيح اشتراك ولا بيانات مستخدم خاصة.
    const payload = JSON.stringify({
      title: notification.title.slice(0, 120),
      body: notification.body.slice(0, 300),
      path: safeInternalPath(notification.action_path),
      tag: notification.id,
    });

    let deliveredToProvider = 0;
    let permanentErrors = 0;
    /** أخطاء 401/403: دائمة لكنها لا تعني اشتراكاً ميتاً، فلا تُلغى الأجهزة. */
    let configErrors = 0;
    let transientErrors = 0;
    let lastStatus: number | null = null;
    let lastSummary: string | null = null;

    for (const device of devices) {
      try {
        const response = await webpush.sendNotification(
          {
            endpoint: device.endpoint,
            keys: { p256dh: device.p256dh, auth: device.auth },
          },
          payload,
          { TTL: 60 * 60 * 24, timeout: 10_000 },
        );
        deliveredToProvider += 1;
        lastStatus = response.statusCode;
        lastSummary = null;
      } catch (error) {
        const info = classifyError(error);
        lastStatus = info.statusCode;
        lastSummary = info.summary;
        if (info.permanent) {
          permanentErrors += 1;
          if (info.revokeSubscription) {
            // اشتراك منتهي (404/410): إلغاء ناعم بدلاً من حذف، وبلا إعادة محاولة.
            await admin
              .from("push_subscriptions")
              .update({ revoked_at: nowIso })
              .eq("id", device.id)
              .is("revoked_at", null);
          } else {
            // 400/401/403: خطأ دائم في الإعداد/الحمولة؛ لا نُلغي اشتراكات المستخدمين.
            configErrors += 1;
          }
        } else {
          transientErrors += 1;
        }
      }
    }

    if (deliveredToProvider > 0) {
      const finalized = await finalize(row, {
        status: "sent",
        sent_at: nowIso,
        last_attempt_at: nowIso,
        attempt_count: attemptNo,
        last_error_code: null,
        last_error_summary: null,
      });
      if (!finalized) continue;
      await recordAttempt(row.id, attemptNo, "sent", lastStatus, null);
      result.sent += 1;
    } else if (transientErrors > 0 && attemptNo < MAX_ATTEMPTS) {
      const backoffMinutes = Math.min(60, 2 ** (attemptNo - 1));
      const finalized = await finalize(row, {
        status: "pending",
        attempt_count: attemptNo,
        last_attempt_at: nowIso,
        next_attempt_at: pgTimestamp(
          new Date(now.getTime() + backoffMinutes * 60 * 1000),
        ),
        last_error_code: "transient",
        last_error_summary: lastSummary,
      });
      if (!finalized) continue;
      await recordAttempt(row.id, attemptNo, "failed_transient", lastStatus, lastSummary);
      result.transient += 1;
    } else {
      const finalized = await finalize(row, {
        status: "failed",
        attempt_count: attemptNo,
        last_attempt_at: nowIso,
        last_error_code:
          configErrors > 0 && permanentErrors === configErrors
            ? "push_config_error"
            : permanentErrors > 0
              ? "invalid_subscription"
              : "attempts_exhausted",
        last_error_summary: lastSummary,
      });
      if (!finalized) continue;
      await recordAttempt(
        row.id,
        attemptNo,
        "failed_permanent",
        lastStatus,
        lastSummary,
      );
      result.failed += 1;
    }
  }

  return result;
}
