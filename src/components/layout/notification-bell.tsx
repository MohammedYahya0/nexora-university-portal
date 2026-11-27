"use client";

/**
 * جرس الإشعارات الحيّ — المرحلة الخامسة (الخطوة F).
 *
 * يستبدل الرابط الثابت في الشريط العلوي: العدد من RPC تحت RLS، وأحدث خمسة
 * إشعارات من الخادم، مع إشارة Realtime لإعادة الجلب (لا محتوى من القناة).
 * لا يوجد هنا أي بيانات تجريبية ولا افتراض بأن Push مُفعّل.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, LoaderCircle } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  getLatestNotifications,
  getUnreadNotificationCount,
  type NotificationListItem,
} from "@/features/notifications/server/notification-queries";
import { subscribeToNotificationChanges } from "@/features/notifications/client/realtime";
import {
  notificationIcon,
  notificationLabel,
  safeActionPath,
} from "@/features/notifications/components/notification-presentation";

export interface NotificationBellProps {
  userId: string;
  href: string;
  /** قيمة أولية اختيارية من التخطيط؛ تُستبدل بالعدد الحقيقي عند التحميل. */
  initialCount?: number;
}

export function NotificationBell({
  userId,
  href,
  initialCount = 0,
}: NotificationBellProps) {
  const [count, setCount] = useState(initialCount);
  const [latest, setLatest] = useState<NotificationListItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  /** دالة خالصة تجلب اللقطة من الخادم بلا أي تعديل للحالة. */
  const loadSnapshot = useCallback(async () => {
    await Promise.resolve();
    return Promise.all([getUnreadNotificationCount(), getLatestNotifications()]);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [nextCount, items] = await loadSnapshot();
      setCount(nextCount);
      setLatest(items);
      setFailed(false);
    } catch {
      // عند الفشل نُبقي العدد الأخير المعروف ولا نُظهره كـ«لا توجد إشعارات».
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [loadSnapshot]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [nextCount, items] = await loadSnapshot();
        if (!active) return;
        setCount(nextCount);
        setLatest(items);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadSnapshot]);

  useEffect(() => {
    if (!userId) return;
    return subscribeToNotificationChanges(userId, () => {
      void refresh();
    });
  }, [userId, refresh]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const label =
    count > 0 ? `الإشعارات — لديك ${formatNumber(count)} إشعارات غير مقروءة` : "الإشعارات";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls="notification-bell-panel"
        title="الإشعارات"
        onClick={() => {
          setOpen((current) => !current);
          if (!open) void refresh();
        }}
        className="relative inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
      >
        <Bell className="size-4" aria-hidden="true" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -end-1.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-bell-panel"
          role="region"
          aria-label="أحدث الإشعارات"
          className="absolute end-0 top-12 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-card)] border border-border bg-card shadow-raised"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">أحدث الإشعارات</p>
            {loading && <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-hidden="true" />}
          </div>

          {failed ? (
            <div role="alert" className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
              <p>تعذّر تحميل الإشعارات.</p>
              <button
                type="button"
                onClick={() => void refresh()}
                className="rounded-[var(--radius-control)] border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : latest.length === 0 ? (
            <EmptyState
              icon={<Bell />}
              title="لا توجد إشعارات"
              description="ستظهر الإشعارات الجديدة هنا."
              level={3}
              className="py-8"
            />
          ) : (
            <ul className="divide-y divide-border">
              {latest.map((item) => (
                <li key={item.recipientId}>
                  <Link
                    href={safeActionPath(item.actionPath)}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex gap-3 px-4 py-3 transition-colors hover:bg-muted",
                      !item.readAt && "bg-accent-50/40 dark:bg-accent-900/15",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-muted text-muted-foreground [&>svg]:size-4"
                    >
                      {notificationIcon(item.type)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {item.title}
                        </span>
                        {!item.readAt && (
                          <span className="size-2 shrink-0 rounded-full bg-accent" aria-label="جديد" />
                        )}
                      </span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{item.body}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {notificationLabel(item.type)} · {formatDate(item.createdAt)} —{" "}
                        {formatTime(item.createdAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-border px-4 py-2.5 text-center">
            <Link
              href={href}
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-accent transition-colors hover:underline"
            >
              عرض كل الإشعارات
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
