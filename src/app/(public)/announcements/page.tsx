import type { Metadata } from "next";
import { Alert } from "@/components/feedback/alert";
import { PageHeader } from "@/components/layout/page-header";
import { AnnouncementBrowser } from "@/features/announcements/announcement-browser";
import { latestAnnouncements } from "@/data/mock";

export const metadata: Metadata = {
  title: "الإعلانات العامة",
  description: "إعلانات الجامعة والكلية المتاحة للزائر قبل تسجيل الدخول.",
};

export default function PublicAnnouncementsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        title="الإعلانات العامة"
        description="تابع أهم الإعلانات الأكاديمية والإدارية والفعاليات المتاحة للجميع."
        breadcrumbs={[{ label: "الرئيسية", href: "/" }, { label: "الإعلانات" }]}
      />

      <div className="mt-6 flex flex-col gap-6">
        <Alert tone="warning" title="تنبيه: بيانات عرض تجريبية">
          الإعلانات المعروضة هنا أمثلة للعرض والتصميم فقط، ولا تُقرأ من قاعدة البيانات، ولا
          تصدر عن جهة رسمية. الإعلانات الحقيقية تظهر للمستخدم المصادَق داخل مساحته بحسب
          انتسابه وصلاحياته.
        </Alert>

        <AnnouncementBrowser announcements={latestAnnouncements} />
      </div>
    </div>
  );
}
