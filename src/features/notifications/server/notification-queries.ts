"use server";

/**
 * استعلامات واجهات الإشعارات — المرحلة الخامسة (الخطوة F).
 *
 * كل الدوال هنا تتحقق من الجلسة بنفسها؛ لا تفترض أن الوسيط (proxy) قد حماها.
 * مصدر الحقيقة هو قاعدة البيانات تحت RLS:
 * - `notification_recipients` محصورة بـ`user_id = auth.uid()`.
 * - تعليم القراءة يتم عبر دوال `023` المغلقة (تأخذ المستخدم من الجلسة).
 * - السجل الإداري مشروط بـ`system_admin` أو `audit.read`، والقرار النهائي لـRLS.
 *
 * لا تُستخدم أي بيانات تجريبية، ولا تُقرأ مفاتيح الاشتراك أو عناوينه هنا.
 */

import { getCurrentUser, getViewerContext } from "@/lib/auth";
import { contextHasPermission, contextIsSystemAdmin } from "@/lib/auth/access";
import { getAcademicClient } from "@/lib/data/academic";
import type {
  NotificationOutboxStatus,
  NotificationSourceType,
  NotificationType,
} from "@/types/database";
import { NOTIFICATION_TYPES } from "../types";

export type NotificationListItem = {
  recipientId: string;
  notificationId: string;
  type: NotificationType;
  sourceType: NotificationSourceType;
  title: string;
  body: string;
  actionPath: string | null;
  createdAt: string;
  readAt: string | null;
};

export type NotificationPage = {
  items: NotificationListItem[];
  total: number;
  hasMore: boolean;
};

export type NotificationMutationResult = {
  ok: boolean;
  message?: string;
  count?: number;
};

export type AdminNotificationFilters = {
  /** تاريخ بصيغة YYYY-MM-DD (يُحوَّل إلى نطاق زمني كامل). */
  from?: string | null;
  to?: string | null;
  type?: NotificationType | null;
  status?: NotificationOutboxStatus | null;
};

export type AdminNotificationItem = {
  id: string;
  type: NotificationType;
  sourceType: NotificationSourceType;
  title: string;
  body: string;
  createdAt: string;
  audienceLabel: string;
  audienceCount: number;
};

export type AdminNotificationPage = {
  items: AdminNotificationItem[];
  total: number;
  hasMore: boolean;
};

export type AdminNotificationSummary = {
  notificationsCount: number;
  recipientsCount: number;
  unreadCount: number;
  pushSent: number;
  pushFailed: number;
};

const USER_PAGE_SIZE = 10;
const ADMIN_PAGE_SIZE = 20;
const LATEST_SIZE = 5;

function clamp(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(parsed)));
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

/** YYYY-MM-DD فقط؛ أي صيغة أخرى تُتجاهل بدل تمريرها إلى الاستعلام. */
function isoDayBoundary(value: unknown, endOfDay: boolean): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return endOfDay ? `${value}T23:59:59Z` : `${value}T00:00:00Z`;
}

function knownType(value: unknown): NotificationType | null {
  return typeof value === "string" && NOTIFICATION_TYPES.includes(value as NotificationType)
    ? (value as NotificationType)
    : null;
}

const OUTBOX_STATUSES: readonly NotificationOutboxStatus[] = [
  "pending",
  "processing",
  "sent",
  "failed",
  "cancelled",
];

function knownStatus(value: unknown): NotificationOutboxStatus | null {
  return typeof value === "string" && OUTBOX_STATUSES.includes(value as NotificationOutboxStatus)
    ? (value as NotificationOutboxStatus)
    : null;
}

async function canReadAdminLog(): Promise<boolean> {
  const context = await getViewerContext();
  return contextIsSystemAdmin(context) || contextHasPermission(context, "audit.read");
}

type RecipientRow = {
  id: string;
  notification_id: string;
  created_at: string;
  read_at: string | null;
};

type NotificationRow = {
  id: string;
  notification_type: NotificationType;
  event_type: NotificationSourceType;
  title: string;
  body: string;
  action_path: string | null;
  created_at: string;
};

async function loadUserPage(offset: number, limit: number): Promise<NotificationPage> {
  const empty: NotificationPage = { items: [], total: 0, hasMore: false };
  const client = await getAcademicClient();
  if (!client) return empty;
  const user = await getCurrentUser();
  if (!user) return empty;

  // لا استعلامات متداخلة: الأنواع اليدوية لا تحتوي Relationships.
  const recipientsResult = await client
    .from("notification_recipients")
    .select("id, notification_id, created_at, read_at", { count: "exact" })
    .eq("user_id", user.id)
    .is("archived_at", null)
    .eq("in_app_visible", true)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (recipientsResult.error) {
    console.error(
      `[notifications] تعذّر قراءة المستلمين: ${recipientsResult.error.code ?? "خطأ غير معروف"}`,
    );
    return empty;
  }

  const recipients = (recipientsResult.data ?? []) as RecipientRow[];
  const ids = [...new Set(recipients.map((row) => row.notification_id))];
  const notificationsResult = ids.length
    ? await client
        .from("notifications")
        .select(
          "id, notification_type, event_type, title, body, action_path, created_at",
        )
        .in("id", ids)
    : { data: [], error: null };

  if (notificationsResult.error) {
    console.error(
      `[notifications] تعذّر قراءة الإشعارات: ${notificationsResult.error.code ?? "خطأ غير معروف"}`,
    );
    return empty;
  }

  const byId = new Map<string, NotificationRow>(
    (notificationsResult.data ?? []).map((row) => [row.id, row as NotificationRow]),
  );

  const items: NotificationListItem[] = [];
  for (const recipient of recipients) {
    const notification = byId.get(recipient.notification_id);
    if (!notification) continue;
    items.push({
      recipientId: recipient.id,
      notificationId: notification.id,
      type: notification.notification_type,
      sourceType: notification.event_type,
      title: notification.title,
      body: notification.body,
      actionPath: notification.action_path,
      createdAt: recipient.created_at,
      readAt: recipient.read_at,
    });
  }

  const total = recipientsResult.count ?? 0;
  return { items, total, hasMore: offset + items.length < total };
}

/** عدد غير المقروءة من دالة `023` تحت RLS (لا عدّ يدوي في المتصفح). */
export async function getUnreadNotificationCount(): Promise<number> {
  const client = await getAcademicClient();
  if (!client) return 0;
  const user = await getCurrentUser();
  if (!user) return 0;

  const { data, error } = await client.rpc("notification_unread_count", {});
  if (error) {
    console.error(`[notifications] تعذّر عدّ غير المقروءة: ${error.code ?? "خطأ غير معروف"}`);
    return 0;
  }
  return clamp(data, 0, 0, Number.MAX_SAFE_INTEGER);
}

/** أحدث الإشعارات للقائمة المنسدلة في الجرس. */
export async function getLatestNotifications(): Promise<NotificationListItem[]> {
  const page = await loadUserPage(0, LATEST_SIZE);
  return page.items;
}

/** صفحة مركز الإشعارات (ترقيم من الخادم عبر range). */
export async function getNotificationPage(input: {
  offset: number;
  limit?: number;
}): Promise<NotificationPage> {
  const offset = clamp(input?.offset, 0, 0, 1_000_000);
  const limit = clamp(input?.limit, USER_PAGE_SIZE, 1, USER_PAGE_SIZE);
  return loadUserPage(offset, limit);
}

/** تعليم إشعار واحد كمقروء؛ المعرّف من الصف الذي وصله للمستخدم فقط. */
export async function markNotificationRead(
  recipientId: string,
): Promise<NotificationMutationResult> {
  if (!isUuid(recipientId)) return { ok: false, message: "معرّف الإشعار غير صالح." };

  const client = await getAcademicClient();
  if (!client) return { ok: false, message: "خدمة البيانات غير مهيأة على هذا الخادم." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "الجلسة غير صالحة. سجّل الدخول من جديد." };

  const { error } = await client.rpc("notification_mark_read", { p_recipient: recipientId });
  if (error) {
    console.error(`[notifications] تعذّر تعليم الإشعار: ${error.code ?? "خطأ غير معروف"}`);
    return { ok: false, message: "تعذّر تعليم الإشعار كمقروء. حاول مرة أخرى." };
  }
  return { ok: true };
}

/** تعليم كل إشعارات المستخدم كمقروءة عبر دالة `023` المغلقة. */
export async function markAllNotificationsRead(): Promise<NotificationMutationResult> {
  const client = await getAcademicClient();
  if (!client) return { ok: false, message: "خدمة البيانات غير مهيأة على هذا الخادم." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "الجلسة غير صالحة. سجّل الدخول من جديد." };

  const { data, error } = await client.rpc("notification_mark_all_read", {});
  if (error) {
    console.error(`[notifications] تعذّر تعليم الكل: ${error.code ?? "خطأ غير معروف"}`);
    return { ok: false, message: "تعذّر تعليم الإشعارات كمقروءة. حاول مرة أخرى." };
  }
  return { ok: true, count: clamp(data, 0, 0, Number.MAX_SAFE_INTEGER) };
}

/* ============ السجل الإداري للقراءة فقط ============ */

/** الأرقام فقط من `notification_admin_summary`؛ لا محتوى ولا أسرار. */
export async function getAdminNotificationSummary(
  filters: AdminNotificationFilters = {},
): Promise<AdminNotificationSummary | null> {
  if (!(await canReadAdminLog())) return null;
  const client = await getAcademicClient();
  if (!client) return null;

  const from = isoDayBoundary(filters?.from, false);
  const to = isoDayBoundary(filters?.to, true);
  const args: {
    p_from?: string;
    p_to?: string;
    p_type?: string | null;
    p_status?: string | null;
  } = {};
  if (from) args.p_from = from;
  if (to) args.p_to = to;
  if (knownType(filters?.type)) args.p_type = knownType(filters?.type);
  if (knownStatus(filters?.status)) args.p_status = knownStatus(filters?.status);

  const { data, error } = await client.rpc("notification_admin_summary", args);
  if (error || !data || data.length === 0) {
    if (error) {
      console.error(`[notifications] تعذّر قراءة الملخص الإداري: ${error.code ?? "خطأ غير معروف"}`);
    }
    return null;
  }
  const row = data[0]!;
  return {
    notificationsCount: clamp(row.notifications_count, 0, 0, Number.MAX_SAFE_INTEGER),
    recipientsCount: clamp(row.recipients_count, 0, 0, Number.MAX_SAFE_INTEGER),
    unreadCount: clamp(row.unread_count, 0, 0, Number.MAX_SAFE_INTEGER),
    pushSent: clamp(row.push_sent, 0, 0, Number.MAX_SAFE_INTEGER),
    pushFailed: clamp(row.push_failed, 0, 0, Number.MAX_SAFE_INTEGER),
  };
}

/** قائمة الإشعارات في نطاق RLS؛ لا كتابة ولا تعديل من هذه الواجهة. */
export async function getAdminNotificationPage(
  filters: AdminNotificationFilters = {},
  pagination: { offset: number; limit?: number } = { offset: 0 },
): Promise<AdminNotificationPage> {
  const empty: AdminNotificationPage = { items: [], total: 0, hasMore: false };
  if (!(await canReadAdminLog())) return empty;
  const client = await getAcademicClient();
  if (!client) return empty;

  const offset = clamp(pagination?.offset, 0, 0, 1_000_000);
  const limit = clamp(pagination?.limit, ADMIN_PAGE_SIZE, 1, ADMIN_PAGE_SIZE);

  let query = client
    .from("notifications")
    .select("id, notification_type, event_type, title, body, action_path, created_at", {
      count: "exact",
    });

  const from = isoDayBoundary(filters?.from, false);
  const to = isoDayBoundary(filters?.to, true);
  const type = knownType(filters?.type);
  if (from) query = query.gte("created_at", from);
  if (to) query = query.lte("created_at", to);
  if (type) query = query.eq("notification_type", type);

  const result = await query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);
  if (result.error) {
    console.error(`[notifications] تعذّر قراءة السجل الإداري: ${result.error.code ?? "خطأ غير معروف"}`);
    return empty;
  }

  const rows = (result.data ?? []) as NotificationRow[];
  const ids = rows.map((row) => row.id);
  const targetsResult = ids.length
    ? await client
        .from("notification_targets")
        .select("notification_id, college_id, department_id, major_id, level_id, cohort_id, section_id, target_user_id")
        .in("notification_id", ids)
    : { data: [], error: null };

  const targetsByNotification = new Map<string, NonNullable<typeof targetsResult.data>[number][]>();
  for (const target of targetsResult.data ?? []) {
    const list = targetsByNotification.get(target.notification_id) ?? [];
    list.push(target);
    targetsByNotification.set(target.notification_id, list);
  }

  const items: AdminNotificationItem[] = rows.map((row) => {
    const targets = targetsByNotification.get(row.id) ?? [];
    const toUser = targets.some((target) => target.target_user_id);
    const narrow = targets.some(
      (target) =>
        target.college_id ||
        target.department_id ||
        target.major_id ||
        target.level_id ||
        target.cohort_id ||
        target.section_id,
    );
    const audienceLabel = toUser
      ? "مستخدم محدد"
      : narrow
        ? "نطاق محدد"
        : targets.length > 0
          ? "نطاق الجامعة"
          : "لا يوجد جمهور مسجّل";
    return {
      id: row.id,
      type: row.notification_type,
      sourceType: row.event_type,
      title: row.title,
      body: row.body,
      createdAt: row.created_at,
      audienceLabel,
      audienceCount: targets.length,
    };
  });

  const total = result.count ?? 0;
  return { items, total, hasMore: offset + items.length < total };
}
