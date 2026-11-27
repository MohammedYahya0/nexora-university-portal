"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  Bell,
  BookOpen,
  Check,
  CircleDot,
  ClipboardList,
  FileText,
  Info,
  Sparkles,
} from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";
import { formatRelativeTime, formatDate } from "@/lib/format";
import { announcementCategoryLabels } from "@/data/mock";
import type { AnnouncementCategory, NotificationItem } from "@/types";

const kindIcon: Record<AnnouncementCategory, ReactNode> = {
  academic: <BookOpen aria-hidden="true" />,
  administrative: <FileText aria-hidden="true" />,
  exams: <ClipboardList aria-hidden="true" />,
  events: <Sparkles aria-hidden="true" />,
  general: <Info aria-hidden="true" />,
};

export interface NotificationsListProps {
  notifications: NotificationItem[];
}

export function NotificationsList({ notifications }: NotificationsListProps) {
  const { toast } = useToast();

  const [readIds, setReadIds] = useState<Set<string>>(
    () => new Set(notifications.filter((item) => item.read).map((item) => item.id)),
  );
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const unreadCount = notifications.filter((item) => !readIds.has(item.id)).length;

  const visible = useMemo(
    () =>
      notifications
        .filter((item) => (filter === "unread" ? !readIds.has(item.id) : true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notifications, readIds, filter],
  );

  function toggleRead(id: string) {
    setReadIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function markAllRead() {
    setReadIds(new Set(notifications.map((item) => item.id)));
    toast({ title: "تم تعليم كل الإشعارات كمقروءة", tone: "success" });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="تصفية الإشعارات"
          className="flex items-center gap-2"
        >
          <Button
            variant={filter === "all" ? "primary" : "outline"}
            size="sm"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            الكل
          </Button>
          <Button
            variant={filter === "unread" ? "primary" : "outline"}
            size="sm"
            aria-pressed={filter === "unread"}
            onClick={() => setFilter("unread")}
            icon={<CircleDot />}
          >
            غير المقروءة
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            غير مقروءة: <span className="font-semibold text-foreground">{unreadCount}</span>
          </p>
          <Button
            variant="outline"
            size="sm"
            icon={<Check />}
            onClick={markAllRead}
            disabled={unreadCount === 0}
          >
            تعليم الكل كمقروء
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell />}
          title="لا إشعارات لعرضها"
          description={
            filter === "unread"
              ? "لا توجد إشعارات غير مقروءة. جرّب عرض الكل."
              : "لا توجد إشعارات في هذه البيانات التجريبية."
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((item) => {
            const isRead = readIds.has(item.id);

            return (
              <li key={item.id}>
                <article
                  className={cn(
                    "flex items-start gap-3 rounded-[var(--radius-card)] border p-4 shadow-card transition-colors",
                    isRead
                      ? "border-border bg-card"
                      : "border-accent/40 bg-accent-50/50 dark:bg-accent-900/20",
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
                    {kindIcon[item.kind]}
                  </span>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-foreground">{item.title}</h2>
                      {!isRead && (
                        <StatusBadge tone="accent" withIcon={false}>
                          جديد
                        </StatusBadge>
                      )}
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{announcementCategoryLabels[item.kind]}</span>
                      <span>
                        <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                      </span>
                      <span>{formatRelativeTime(item.createdAt)}</span>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleRead(item.id)}
                    aria-pressed={isRead}
                    className="shrink-0"
                  >
                    {isRead ? "تعليم كغير مقروء" : "تعليم كمقروء"}
                  </Button>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        حالة القراءة محلية في هذه الجلسة فقط ولا تُحفظ في أي مكان.
      </p>
    </div>
  );
}
