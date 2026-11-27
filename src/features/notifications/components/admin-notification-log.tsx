"use client";

/**
 * سجل الإشعارات الإداري — المرحلة الخامسة (الخطوة F).
 *
 * للقراءة فقط: لا يوجد أي إجراء تعديل هنا. الفلاتر المتاحة (التاريخ، النوع،
 * الحالة) تُمرَّر إلى `notification_admin_summary` للأرقام، وإلى قائمة
 * الإشعارات للتاريخ والنوع. فلتر الحالة لا يُطبَّق على القائمة لأن طابور
 * الإرسال محجوب عن أدوار التطبيق؛ هذا مذكور صراحةً في الواجهة.
 * فلتر الجامعة يعتمد على نطاق RLS فقط لأن الدالة لا تأخذ معلمة جامعة.
 */

import { useState } from "react";
import { ScrollText } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import type { NotificationOutboxStatus, NotificationType } from "@/types/database";
import {
  getAdminNotificationPage,
  getAdminNotificationSummary,
  type AdminNotificationFilters,
  type AdminNotificationPage,
  type AdminNotificationSummary,
} from "../server/notification-queries";
import {
  NOTIFICATION_OUTBOX_STATUS_LABELS,
  NOTIFICATION_TYPES,
  NOTIFICATION_TYPE_LABELS,
} from "../types";
import { notificationLabel } from "./notification-presentation";

export interface AdminNotificationLogProps {
  initialSummary: AdminNotificationSummary | null;
  initialPage: AdminNotificationPage;
}

type FiltersState = {
  from: string;
  to: string;
  type: string;
  status: string;
};

const EMPTY_FILTERS: FiltersState = { from: "", to: "", type: "", status: "" };

export function AdminNotificationLog({
  initialSummary,
  initialPage,
}: AdminNotificationLogProps) {
  const { toast } = useToast();
  const [filters, setFilters] = useState<FiltersState>(EMPTY_FILTERS);
  const [summary, setSummary] = useState(initialSummary);
  const [page, setPage] = useState(initialPage);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const normalized = (): AdminNotificationFilters => ({
    from: filters.from || null,
    to: filters.to || null,
    type: (filters.type || null) as NotificationType | null,
    status: (filters.status || null) as NotificationOutboxStatus | null,
  });

  async function apply() {
    setBusy(true);
    try {
      const [nextSummary, nextPage] = await Promise.all([
        getAdminNotificationSummary(normalized()),
        getAdminNotificationPage(normalized(), { offset: 0 }),
      ]);
      setSummary(nextSummary);
      setPage(nextPage);
    } catch {
      toast({ title: "تعذّر تحميل السجل. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setFilters(EMPTY_FILTERS);
    setBusy(true);
    try {
      const [nextSummary, nextPage] = await Promise.all([
        getAdminNotificationSummary({}),
        getAdminNotificationPage({}, { offset: 0 }),
      ]);
      setSummary(nextSummary);
      setPage(nextPage);
    } catch {
      toast({ title: "تعذّر إعادة تعيين السجل. حاول مرة أخرى.", tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const next = await getAdminNotificationPage(normalized(), { offset: page.items.length });
      setPage((current) => ({
        items: [...current.items, ...next.items],
        total: next.total,
        hasMore: next.hasMore,
      }));
    } catch {
      toast({ title: "تعذّر تحميل المزيد من السجل.", tone: "danger" });
    } finally {
      setLoadingMore(false);
    }
  }

  const typeOptions = [
    { value: "", label: "كل الأنواع" },
    ...NOTIFICATION_TYPES.map((type) => ({
      value: type,
      label: NOTIFICATION_TYPE_LABELS[type],
    })),
  ];
  const statusOptions = [
    { value: "", label: "كل الحالات" },
    ...Object.entries(NOTIFICATION_OUTBOX_STATUS_LABELS).map(([value, label]) => ({
      value,
      label,
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Alert tone="info" title="سجل للقراءة فقط">
        تعرض هذه الصفحة الإشعارات وأرقامها ضمن نطاق وصولك عبر RLS. لا يمكن تعديل الإشعارات أو
        إعادة إرسالها من هنا. نطاق الجامعة مقيد بتكليفك عبر RLS ولا يوجد له حقل منفصل.
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle level={2}>الفلاتر</CardTitle>
          <CardDescription>
            التاريخ والنوع يؤثران على الأرقام والقائمة. الحالة تؤثر على الأرقام فقط لأن طابور
            الإرسال غير متاح لأدوات التطبيق.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">من تاريخ</span>
              <Input
                type="date"
                value={filters.from}
                onChange={(event) => setFilters({ ...filters, from: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">إلى تاريخ</span>
              <Input
                type="date"
                value={filters.to}
                onChange={(event) => setFilters({ ...filters, to: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">النوع</span>
              <Select
                options={typeOptions}
                value={filters.type}
                onChange={(event) => setFilters({ ...filters, type: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-foreground">حالة الإرسال (للأرقام)</span>
              <Select
                options={statusOptions}
                value={filters.status}
                onChange={(event) => setFilters({ ...filters, status: event.target.value })}
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void apply()} loading={busy}>
              تطبيق الفلاتر
            </Button>
            <Button variant="outline" onClick={() => void reset()} disabled={busy}>
              إعادة ضبط
            </Button>
          </div>
        </CardContent>
      </Card>

      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "الإشعارات", value: summary.notificationsCount },
            { label: "المستلمون", value: summary.recipientsCount },
            { label: "غير المقروءة", value: summary.unreadCount },
            { label: "قُبِل للإرسال", value: summary.pushSent },
            { label: "فشل الإرسال", value: summary.pushFailed },
          ].map((stat) => (
            <Card key={stat.label} className="p-4">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-xl font-bold text-foreground">{formatNumber(stat.value)}</p>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle level={2}>الإشعارات ضمن النطاق</CardTitle>
          <CardDescription>إجمالي النتائج: {formatNumber(page.total)}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {page.items.length === 0 ? (
            <EmptyState
              icon={<ScrollText />}
              title="لا إشعارات ضمن هذه الفلاتر"
              description="جرّب توسيع النطاق الزمني أو إعادة ضبط الفلاتر."
              level={3}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {page.items.map((item) => (
                <li key={item.id}>
                  <article className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-border p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                      <StatusBadge tone="neutral" withIcon={false}>
                        {notificationLabel(item.type)}
                      </StatusBadge>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <time dateTime={item.createdAt}>
                        {formatDate(item.createdAt)} — {formatTime(item.createdAt)}
                      </time>
                      <span>{item.audienceLabel}</span>
                      <span>جمهور: {formatNumber(item.audienceCount)}</span>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}

          {page.hasMore && (
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => void loadMore()}
                loading={loadingMore}
                disabled={busy}
              >
                تحميل المزيد
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
