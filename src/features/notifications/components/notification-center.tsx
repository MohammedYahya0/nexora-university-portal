"use client";

/**
 * مركز الإشعارات — المرحلة الخامسة (الخطوة F).
 *
 * البيانات حقيقية بالكامل من `023` تحت RLS. الترقيم من الخادم عبر `range()`
 * وزر «تحميل المزيد»؛ لا جلب لكل الصفوف ولا محاكاة محلية للقراءة.
 * Realtime يُستخدم كإشارة لإعادة الجلب فقط، ومصدر الحقيقة قاعدة البيانات.
 */

import { useCallback, useEffect, useState } from "react";
import { Bell, Check, LoaderCircle } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  getNotificationPage,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationListItem,
  type NotificationPage,
} from "../server/notification-queries";
import {
  notificationIcon,
  notificationLabel,
  safeActionPath,
} from "./notification-presentation";
import { subscribeToNotificationChanges } from "../client/realtime";

export interface NotificationCenterProps {
  userId: string;
  initialPage: NotificationPage;
  initialUnreadCount: number;
}

export function NotificationCenter({
  userId,
  initialPage,
  initialUnreadCount,
}: NotificationCenterProps) {
  const { toast } = useToast();
  const [items, setItems] = useState<NotificationListItem[]>(initialPage.items);
  const [total, setTotal] = useState(initialPage.total);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [actionPending, setActionPending] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const [page, count] = await Promise.all([
        getNotificationPage({ offset: 0 }),
        getUnreadNotificationCount(),
      ]);
      setItems(page.items);
      setTotal(page.total);
      setHasMore(page.hasMore);
      setUnreadCount(count);
    } catch {
      toast({ title: "تعذّر تحديث الإشعارات. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setRefreshing(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!userId) return;
    return subscribeToNotificationChanges(userId, () => {
      void reload();
    });
  }, [userId, reload]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = await getNotificationPage({ offset: items.length });
      setItems((current) => [...current, ...page.items]);
      setTotal(page.total);
      setHasMore(page.hasMore);
    } catch {
      toast({ title: "تعذّر تحميل المزيد من الإشعارات.", tone: "danger" });
    } finally {
      setLoadingMore(false);
    }
  }

  async function markRead(item: NotificationListItem) {
    if (item.readAt) return;
    setActionPending(item.recipientId);
    try {
      const result = await markNotificationRead(item.recipientId);
      if (!result.ok) {
        toast({ title: result.message ?? "تعذّر تحديث الإشعار.", tone: "danger" });
        return;
      }
      setItems((current) =>
        current.map((row) =>
          row.recipientId === item.recipientId
            ? { ...row, readAt: new Date().toISOString() }
            : row,
        ),
      );
      setUnreadCount((current) => Math.max(0, current - 1));
    } catch {
      toast({ title: "تعذّر تحديث الإشعار. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setActionPending(null);
    }
  }

  async function markAllRead() {
    setActionPending("all");
    try {
      const result = await markAllNotificationsRead();
      if (!result.ok) {
        toast({ title: result.message ?? "تعذّر تحديث الإشعارات.", tone: "danger" });
        return;
      }
      await reload();
      toast({ title: "تم تعليم الإشعارات كمقروءة", tone: "success" });
    } catch {
      toast({ title: "تعذّر تحديث الإشعارات. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setActionPending(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          لديك <span className="font-semibold text-foreground">{formatNumber(unreadCount)}</span>{" "}
          إشعار غير مقروء من أصل {formatNumber(total)}.
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<LoaderCircle className={refreshing ? "animate-spin" : ""} />}
            onClick={() => void reload()}
            disabled={refreshing || actionPending !== null}
          >
            تحديث
          </Button>
          <Button
            variant="outline"
            size="sm"
            icon={<Check />}
            onClick={() => void markAllRead()}
            disabled={unreadCount === 0 || actionPending !== null}
          >
            تعليم الكل كمقروء
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell />}
            title="لا توجد إشعارات"
            description="ستظهر هنا الإشعارات المرسلة إليك عند صدور محتوى جديد ضمن نطاقك."
            level={2}
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const isRead = Boolean(item.readAt);
            return (
              <li key={item.recipientId}>
                <Card
                  className={cn(
                    "flex flex-col gap-3 p-4 sm:flex-row sm:items-start",
                    !isRead && "border-accent/40 bg-accent-50/40 dark:bg-accent-900/15",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] [&>svg]:size-5",
                      isRead
                        ? "bg-muted text-muted-foreground"
                        : "bg-accent-50 text-accent-700 dark:bg-accent-900 dark:text-accent-100",
                    )}
                  >
                    {notificationIcon(item.type)}
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-foreground">{item.title}</h2>
                      {!isRead && (
                        <StatusBadge tone="accent" withIcon={false}>
                          جديد
                        </StatusBadge>
                      )}
                      <StatusBadge tone="neutral" withIcon={false}>
                        {notificationLabel(item.type)}
                      </StatusBadge>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <time dateTime={item.createdAt}>
                        {formatDate(item.createdAt)} — {formatTime(item.createdAt)}
                      </time>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {item.actionPath && (
                      <Button
                        variant="ghost"
                        size="sm"
                        href={safeActionPath(item.actionPath)}
                        onClick={() => {
                          if (!isRead) void markRead(item);
                        }}
                      >
                        فتح
                      </Button>
                    )}
                    {!isRead && (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Check />}
                        loading={actionPending === item.recipientId}
                        disabled={actionPending !== null}
                        onClick={() => void markRead(item)}
                      >
                        مقروء
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => void loadMore()}
            loading={loadingMore}
            disabled={refreshing || actionPending !== null}
          >
            تحميل المزيد
          </Button>
        </div>
      )}

      <Alert tone="info" title="معلومة عن التحديث المباشر">
        يتحدّث المركز تلقائياً عند ورود إشعار جديد. مسار Push خارجي غير مُهيَّأ على هذا الخادم،
        لكن الإشعارات داخل التطبيق تعمل بشكل مستقل.
      </Alert>
    </div>
  );
}
