/**
 * معاينة إعلان للقراءة فقط — المرحلة الرابعة (E).
 *
 * مكوّن نقي (بلا خطافات) يُستخدم في نافذة تفاصيل الإعلان وفي صفحة الاستهداف،
 * ويعرض المحتوى والجمهور والنافذة الزمنية كما سيراه القارئ.
 */

import { StatusBadge } from "@/components/ui/status-badge";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { formatDate } from "@/lib/format";
import {
  announcementAudienceLabel,
  announcementPriorityLabel,
  announcementPriorityTone,
} from "@/lib/status-labels";
import type { AcademicAnnouncement } from "@/types/academic";

function windowText(row: AcademicAnnouncement): string {
  const from = row.startsAt ? formatDate(row.startsAt) : "غير محدّد";
  const to = row.endsAt ? formatDate(row.endsAt) : "غير محدّد";
  if (!row.startsAt && !row.endsAt) return "دون نافذة زمنية (ظاهر دائماً بعد النشر)";
  return `من ${from} إلى ${to}`;
}

export function AnnouncementPreview({ row }: { row: AcademicAnnouncement }) {
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-muted/40 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <AcademicStatusBadge status={row.status} />
        <StatusBadge tone={announcementPriorityTone(row.priority)} withIcon={false}>
          {`أولوية: ${announcementPriorityLabel(row.priority)}`}
        </StatusBadge>
        <StatusBadge tone="accent" withIcon={false}>
          {announcementAudienceLabel(row.audienceScope)}
        </StatusBadge>
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-base font-semibold text-foreground">{row.title}</h3>
        <p className="text-xs text-muted-foreground">
          {row.universityName} · الجمهور: {row.audienceSummary}
        </p>
      </div>

      <p className="whitespace-pre-wrap text-sm leading-7 text-foreground">{row.body}</p>

      <dl className="grid gap-2 border-t border-border pt-3 text-xs sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">النافذة الزمنية</dt>
          <dd className="text-foreground">{windowText(row)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">تاريخ النشر</dt>
          <dd className="text-foreground">
            {row.publishedAt ? formatDate(row.publishedAt) : "لم يُنشر بعد"}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">المنشئ</dt>
          <dd className="text-foreground">{row.createdByName ?? "—"}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">آخر تحديث</dt>
          <dd className="text-foreground">{formatDate(row.updatedAt)}</dd>
        </div>
      </dl>
    </div>
  );
}
