import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { DataCard } from "@/components/ui/data-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { AnnouncementPreview } from "@/features/announcements/announcement-preview";
import { AnnouncementPublishButton } from "@/features/announcements/announcement-publish-button";
import { AnnouncementTargetingPanel } from "@/features/announcements/announcement-targeting-panel";
import { AcademicStatusBadge } from "@/features/shared/academic-status-badge";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import {
  loadAnnouncementsSnapshot,
  mapAnnouncementTargets,
  mapAnnouncements,
} from "@/lib/data/announcements";
import { formatDate } from "@/lib/format";
import {
  announcementAudienceLabel,
  announcementPriorityLabel,
  announcementPriorityTone,
} from "@/lib/status-labels";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "جمهور الإعلان",
  description: "ملخص الإعلان وجمهوره المستهدف.",
};

function DefinitionRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

export default async function AdminAnnouncementDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [academic, announcements, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadAnnouncementsSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !announcements) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="جمهور الإعلان" />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const announcement = mapAnnouncements(announcements, academic).find(
    (row) => row.id === id,
  );
  if (!announcement) notFound();

  const targets = mapAnnouncementTargets(announcements, academic).filter(
    (target) => target.announcementId === announcement.id,
  );

  const options = {
    colleges: academic.colleges.map((row) => ({
      id: row.id,
      name: row.name,
      universityId: row.university_id,
    })),
    departments: academic.departments.map((row) => ({
      id: row.id,
      name: row.name,
      collegeId: row.college_id,
    })),
    majors: academic.majors.map((row) => ({
      id: row.id,
      name: row.name,
      collegeId: row.college_id,
    })),
    levels: academic.levels.map((row) => ({
      id: row.id,
      name: row.name,
      majorId: row.major_id,
    })),
    cohorts: academic.cohorts.map((row) => ({
      id: row.id,
      name: row.name,
      levelId: row.level_id,
    })),
    sections: academic.sections.map((row) => ({
      id: row.id,
      code: row.code,
      cohortId: row.cohort_id,
    })),
  };

  const canManage = contextHasPermission(context, "announcements.manage");
  const canPublish = contextHasPermission(context, "announcements.publish");
  const showPublish = canPublish && announcement.status === "draft";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={announcement.title}
        description="ملخص الإعلان وجمهوره المستهدف."
        breadcrumbs={[
          { label: "لوحة الإدارة", href: "/admin" },
          { label: "الإعلانات", href: "/admin/announcements" },
          { label: announcement.title },
        ]}
        meta={
          <>
            <AcademicStatusBadge status={announcement.status} />
            <StatusBadge tone={announcementPriorityTone(announcement.priority)} withIcon={false}>
              {announcementPriorityLabel(announcement.priority)}
            </StatusBadge>
          </>
        }
        actions={
          <>
            {showPublish && (
              <AnnouncementPublishButton id={announcement.id} title={announcement.title} />
            )}
            <Button
              variant="outline"
              href="/admin/announcements"
              icon={<ArrowRight />}
              iconPosition="start"
            >
              عودة إلى الإعلانات
            </Button>
          </>
        }
      />

      <DataCard title="ملخص الإعلان" description="البيانات الأساسية وحالة النشر.">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DefinitionRow label="الجامعة" value={announcement.universityName} />
          <DefinitionRow
            label="نطاق الجمهور"
            value={announcementAudienceLabel(announcement.audienceScope)}
          />
          <DefinitionRow label="ملخّص الجمهور" value={announcement.audienceSummary} />
          <DefinitionRow label="المنشئ" value={announcement.createdByName ?? "—"} />
          <DefinitionRow
            label="تاريخ النشر"
            value={
              announcement.publishedAt ? formatDate(announcement.publishedAt) : "لم يُنشر بعد"
            }
          />
          <DefinitionRow
            label="النافذة الزمنية"
            value={
              announcement.startsAt || announcement.endsAt
                ? `${announcement.startsAt ? formatDate(announcement.startsAt) : "—"} ← ${
                    announcement.endsAt ? formatDate(announcement.endsAt) : "—"
                  }`
                : "دون نافذة زمنية"
            }
          />
          <DefinitionRow label="تاريخ الإنشاء" value={formatDate(announcement.createdAt)} />
          <DefinitionRow label="آخر تحديث" value={formatDate(announcement.updatedAt)} />
        </dl>
      </DataCard>

      <DataCard title="معاينة الإعلان" description="كما سيظهر للقارئ.">
        <AnnouncementPreview row={announcement} />
      </DataCard>

      <AnnouncementTargetingPanel
        announcement={announcement}
        targets={targets}
        options={options}
        canManage={canManage}
      />
    </div>
  );
}
