import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AnnouncementsManager } from "@/features/announcements/announcements-manager";
import { getViewerContext } from "@/lib/auth";
import { contextHasPermission } from "@/lib/auth/access";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import {
  loadAnnouncementsSnapshot,
  mapAnnouncements,
} from "@/lib/data/announcements";
import { canAccessScope } from "@/lib/permissions";
import type { AcademicAnnouncementAudience } from "@/types/academic";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "إدارة الإعلانات",
  description: "نشر وتعديل الإعلانات الموجّهة ضمن نطاق تكليف المندوب.",
};

const breadcrumbs = [
  { label: "مساحة المندوب", href: "/delegate" },
  { label: "إدارة الإعلانات" },
];

export default async function DelegateAnnouncementsPage() {
  const [academic, announcements, context] = await Promise.all([
    loadAcademicSnapshot(),
    loadAnnouncementsSnapshot(),
    getViewerContext(),
  ]);

  if (!academic || !announcements) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="إدارة الإعلانات" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const rows = mapAnnouncements(announcements, academic);
  const universities = academic.universities.map((row) => ({
    id: row.id,
    name: row.name,
  }));

  const canManage = contextHasPermission(context, "announcements.manage");
  const canPublish = contextHasPermission(context, "announcements.publish");

  // المندوب لا يغطّي الجامعة كاملةً، فيكون الافتراضي «موجّه» لأن القاعدة ترفض
  // إنشاء إعلان جامعي عام خارج نطاقه. القرار النهائي لـRLS.
  const coversUniversity =
    context !== null &&
    academic.universities.some((university) =>
      canAccessScope(context, {
        universityId: university.id,
        collegeId: null,
        departmentId: null,
        majorId: null,
        levelId: null,
        cohortId: null,
        sectionId: null,
      }),
    );
  const defaultAudienceScope: AcademicAnnouncementAudience = coversUniversity
    ? "university"
    : "targeted";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إدارة الإعلانات"
        description="أنشئ إعلاناً موجّهاً لطلاب نطاق تكليفك، أضف جمهوره ثم انشره بصلاحية النشر."
        breadcrumbs={breadcrumbs}
      />

      <Alert tone="info" title="كيف يعمل الإعلان؟">
        يُحفظ الإعلان الجديد كـ«مسودة»، والنشر انتقال صريح بصلاحية النشر. الإعلان الموجّه لا يمكن
        نشره بلا جمهور محدد، وكل فئة مستهدفة يجب أن تكون داخل نطاق تكليفك. البيانات المعروضة
        مقيّدة بـRLS.
      </Alert>

      <AnnouncementsManager
        rows={rows}
        universities={universities}
        canCreate={canManage}
        canUpdate={canManage}
        canArchive={canManage}
        canPublish={canPublish}
        defaultAudienceScope={defaultAudienceScope}
      />
    </div>
  );
}
