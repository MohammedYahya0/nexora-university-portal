import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Layers,
  Library,
  Megaphone,
  ShieldCheck,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataCard } from "@/components/ui/data-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { getViewerContext } from "@/lib/auth";
import { delegateScopeInfo } from "@/lib/delegate-scope";
import { loadAcademicSnapshot } from "@/lib/data/academic";
import { loadAnnouncementsSnapshot, mapAnnouncements } from "@/lib/data/announcements";
import { loadCoursesSnapshot, mapCourses, mapCourseOfferings } from "@/lib/data/courses";
import { loadExamsSnapshot, mapExams } from "@/lib/data/exams";
import { loadResourcesSnapshot, mapResources } from "@/lib/data/resources";
import { loadSchedulesSnapshot, mapSchedules } from "@/lib/data/schedules";
import { formatRelativeTime } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "لوحة المندوب",
  description: "ملخص المحتوى ضمن نطاق التكليف وآخر التحديثات من السجلات الحقيقية.",
};

interface UpdateEntry {
  id: string;
  kind: string;
  title: string;
  href: string;
  at: string;
}

export default async function DelegateDashboardPage() {
  const [academic, courses, schedules, announcements, resources, exams, context] =
    await Promise.all([
      loadAcademicSnapshot(),
      loadCoursesSnapshot(),
      loadSchedulesSnapshot(),
      loadAnnouncementsSnapshot(),
      loadResourcesSnapshot(),
      loadExamsSnapshot(),
      getViewerContext(),
    ]);

  const ready =
    academic && courses && schedules && announcements && resources && exams;

  const breadcrumbs = [
    { label: "الرئيسية", href: "/" },
    { label: "مساحة المندوب" },
  ];

  if (!ready) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="لوحة المندوب" breadcrumbs={breadcrumbs} />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const scope = delegateScopeInfo(context, academic);
  const offerings = mapCourseOfferings(courses, academic);
  const courseRows = mapCourses(courses, academic);
  const scheduleRows = mapSchedules(schedules, offerings);
  const announcementRows = mapAnnouncements(announcements, academic);
  const resourceRows = mapResources(resources, academic, courseRows, offerings);
  const examRows = mapExams(exams, offerings);

  const scopeRows = [
    { label: "الجامعة", value: scope?.universityName ?? "—" },
    { label: "الكلية", value: scope?.collegeName ?? "—" },
    { label: "التخصص", value: scope?.majorName ?? "—" },
    {
      label: "المستويات",
      value: scope && scope.levelNames.length > 0 ? scope.levelNames.join("، ") : "—",
    },
    {
      label: "الدفعات",
      value: scope && scope.cohortNames.length > 0 ? scope.cohortNames.join("، ") : "—",
    },
  ];

  const contentSummary = [
    {
      href: "/delegate/schedules",
      label: "الجداول",
      count: scheduleRows.length,
      hint: "حصة مجدولة",
      icon: <CalendarDays aria-hidden="true" />,
    },
    {
      href: "/delegate/announcements",
      label: "الإعلانات",
      count: announcementRows.filter((row) => row.status === "published").length,
      hint: "إعلان منشور",
      icon: <Megaphone aria-hidden="true" />,
    },
    {
      href: "/delegate/resources",
      label: "الملفات",
      count: resourceRows.filter((row) => row.status === "active").length,
      hint: "ملف نشط",
      icon: <Library aria-hidden="true" />,
    },
    {
      href: "/delegate/exams",
      label: "الاختبارات",
      count: examRows.filter((row) => row.status === "scheduled" || row.status === "modified").length,
      hint: "اختبار مجدول",
      icon: <ClipboardList aria-hidden="true" />,
    },
  ];

  const updates: UpdateEntry[] = [
    ...scheduleRows.map((row) => ({
      id: `schedule-${row.id}`,
      kind: "حصة",
      title: row.offeringLabel,
      href: "/delegate/schedules",
      at: row.updatedAt,
    })),
    ...announcementRows.map((row) => ({
      id: `announcement-${row.id}`,
      kind: "إعلان",
      title: row.title,
      href: "/delegate/announcements",
      at: row.updatedAt,
    })),
    ...resourceRows.map((row) => ({
      id: `resource-${row.id}`,
      kind: "ملف",
      title: row.title,
      href: "/delegate/resources",
      at: row.updatedAt,
    })),
    ...examRows.map((row) => ({
      id: `exam-${row.id}`,
      kind: "اختبار",
      title: row.title ?? `اختبار ${row.typeLabel}`,
      href: "/delegate/exams",
      at: row.updatedAt,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="لوحة المندوب"
        description="أدر الجداول والإعلانات والملفات والاختبارات ضمن نطاق تكليفك فقط."
        breadcrumbs={breadcrumbs}
        actions={
          <Button href="/delegate/schedules" variant="accent" icon={<ArrowLeft />} iconPosition="end">
            إدارة الجداول
          </Button>
        }
      />

      <Alert tone="warning" title="نطاق التكليف محدود">
        {scope?.detail ?? "لم يتم تحديد نطاق التكليف من السجلات المتاحة."} البيانات المعروضة
        مقيّدة بسياسات الوصول (RLS)، ولا تشمل كليات أو جامعات أخرى.
      </Alert>

      <DataCard
        title="نطاق التكليف"
        description="مُستخرَج من تكليفات المندوب السارية وأسماء الهيكل الأكاديمي."
        actions={
          <StatusBadge tone="warning" icon={<ShieldCheck aria-hidden="true" />}>
            محدود
          </StatusBadge>
        }
      >
        <dl className="grid gap-3 sm:grid-cols-2">
          {scopeRows.map((row) => (
            <div
              key={row.label}
              className="flex flex-col gap-0.5 rounded-[var(--radius-control)] bg-muted px-3 py-2.5"
            >
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className="text-sm font-medium text-foreground">{row.value}</dd>
            </div>
          ))}
        </dl>
      </DataCard>

      <section aria-labelledby="delegate-stats" className="flex flex-col gap-3">
        <h2 id="delegate-stats" className="text-lg font-bold text-foreground">
          ملخص المحتوى
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {contentSummary.map((item) => (
            <StatCard
              key={item.href}
              label={item.label}
              value={String(item.count)}
              hint={item.hint}
              icon={item.icon}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle level={2}>الأقسام القابلة للإدارة</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 sm:grid-cols-2">
              {contentSummary.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex h-full items-center gap-3 rounded-[var(--radius-control)] border border-border bg-card px-4 py-3 transition-colors hover:border-accent/40 hover:bg-muted/50"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-accent-50 text-accent-700 dark:bg-accent-900 dark:text-accent-100 [&>svg]:size-5"
                    >
                      {item.icon}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-foreground">{item.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {item.count} {item.hint}
                      </span>
                    </span>
                    <ArrowLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <DataCard
          title="آخر التحديثات"
          description="أحدث سجلات المحتوى ضمن نطاقك، حسب تاريخ التعديل."
          actions={<Activity className="size-4 text-muted-foreground" aria-hidden="true" />}
        >
          {updates.length === 0 ? (
            <EmptyState
              icon={<Activity />}
              title="لا توجد سجلات بعد"
              description="ستظهر هنا أحدث التغييرات على الجداول والإعلانات والملفات والاختبارات ضمن نطاقك."
            />
          ) : (
            <ol className="flex flex-col gap-3">
              {updates.map((entry) => (
                <li key={entry.id} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-sm font-medium text-foreground">{entry.kind}</p>
                    <p className="line-clamp-1 text-xs leading-relaxed text-muted-foreground">
                      {entry.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatRelativeTime(entry.at)}
                    </p>
                  </div>
                  <Link href={entry.href} className="sr-only">
                    فتح القسم
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </DataCard>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4">
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Layers className="size-4 shrink-0" aria-hidden="true" />
          جميع الإجراءات تُحفظ في قاعدة البيانات عبر إجراءات الخادم المقيدة بصلاحيتك ونطاقك.
        </span>
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
          الأرشفة بدل الحذف النهائي، والتنزيل عبر رابط موقّع قصير العمر.
        </span>
      </div>
    </div>
  );
}
