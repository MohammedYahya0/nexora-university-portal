import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  BookOpen,
  Building,
  CalendarDays,
  CalendarRange,
  CalendarClock,
  CalendarCheck,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Grid2x2,
  Library,
  Megaphone,
  Network,
  Newspaper,
  Rows3,
  School,
  ScrollText,
  ShieldCheck,
  Users,
  UsersRound,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataCard } from "@/components/ui/data-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { productIdentity } from "@/config/product";
import { AuditLogTable } from "@/features/admin/audit-log-table";
import { getViewerContext } from "@/lib/auth";
import { areaRoleLabel, contextHasPermission, contextIsSystemAdmin } from "@/lib/auth/access";
import { loadAcademicSnapshot, overviewFrom } from "@/lib/data/academic";
import { loadAuditLogs } from "@/lib/data/audit";
import { loadCoursesSnapshot, mapCourseOfferings, overviewFromCourses } from "@/lib/data/courses";
import { loadSchedulesSnapshot, overviewFromSchedules } from "@/lib/data/schedules";
import { loadStudentsSnapshot, overviewFromStudents } from "@/lib/data/students";
import { loadDelegatesSnapshot, overviewFromDelegates } from "@/lib/data/delegates";
import {
  loadAnnouncementsSnapshot,
  overviewFromAnnouncements,
} from "@/lib/data/announcements";
import { loadResourcesSnapshot, overviewFromResources } from "@/lib/data/resources";
import { loadExamsSnapshot, mapExams, overviewFromExams } from "@/lib/data/exams";
import {
  loadCalendarSnapshot,
  mapCalendarEvents,
  overviewFromCalendar,
} from "@/lib/data/calendar";
import { formatNumber } from "@/lib/format";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "لوحة الإدارة",
  description: "إحصاءات عامة وإدارة الهيكل الأكاديمي والطلاب والمندوبين والأدوار.",
};

interface DashboardStat {
  id: string;
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
}

interface ManagementArea {
  href: string;
  label: string;
  description: string;
  /** عدد حقيقي من قاعدة البيانات، أو `null` إن لم يُربط بعد. */
  count: number | null;
  countLabel: string;
  icon: ReactNode;
}

export default async function AdminDashboardPage() {
  const [snapshot, coursesSnapshot, schedulesSnapshot, studentsSnapshot, delegatesSnapshot, announcementsSnapshot, resourcesSnapshot, examsSnapshot, calendarSnapshot, context] =
    await Promise.all([
      loadAcademicSnapshot(),
      loadCoursesSnapshot(),
      loadSchedulesSnapshot(),
      loadStudentsSnapshot(),
      loadDelegatesSnapshot(),
      loadAnnouncementsSnapshot(),
      loadResourcesSnapshot(),
      loadExamsSnapshot(),
      loadCalendarSnapshot(),
      getViewerContext(),
    ]);

  const roleLabel = areaRoleLabel(context, "admin");
  const canReadAudit =
    contextIsSystemAdmin(context) || contextHasPermission(context, "audit.read");

  // الإحصاءات الأكاديمية والطلاب والمندوبين والأدوار حقيقية ومستمدة من قاعدة
  // البيانات. سجل العمليات حقيقي أيضاً (المهمة G) ويُقرأ عبر RPC مقيّدة بالنطاق.
  const overview = snapshot ? overviewFrom(snapshot) : null;
  const coursesOverview = coursesSnapshot ? overviewFromCourses(coursesSnapshot) : null;
  const schedulesOverview = schedulesSnapshot ? overviewFromSchedules(schedulesSnapshot) : null;
  const studentsOverview = studentsSnapshot ? overviewFromStudents(studentsSnapshot) : null;
  const delegatesOverview = delegatesSnapshot ? overviewFromDelegates(delegatesSnapshot) : null;
  const announcementsOverview = announcementsSnapshot
    ? overviewFromAnnouncements(announcementsSnapshot)
    : null;
  const resourcesOverview = resourcesSnapshot ? overviewFromResources(resourcesSnapshot) : null;
  const examsOverview =
    examsSnapshot && coursesSnapshot && snapshot
      ? overviewFromExams(mapExams(examsSnapshot, mapCourseOfferings(coursesSnapshot, snapshot)))
      : null;
  const calendarOverview =
    calendarSnapshot && snapshot
      ? overviewFromCalendar(mapCalendarEvents(calendarSnapshot, snapshot))
      : null;
  const rolesCount = delegatesSnapshot ? delegatesSnapshot.roles.length : null;
  const auditResult = canReadAudit ? await loadAuditLogs(5) : null;

  const academicStats: DashboardStat[] = [
    {
      id: "universities",
      label: "الجامعات",
      value: overview?.universities ?? 0,
      hint: "مسجّلة في قاعدة البيانات",
      icon: <Building aria-hidden="true" />,
    },
    {
      id: "colleges",
      label: "الكليات",
      value: overview?.colleges ?? 0,
      hint: "موزّعة على الجامعات",
      icon: <School aria-hidden="true" />,
    },
    {
      id: "departments",
      label: "الأقسام",
      value: overview?.departments ?? 0,
      hint: "أقسام اختيارية",
      icon: <Network aria-hidden="true" />,
    },
    {
      id: "majors",
      label: "التخصصات",
      value: overview?.majors ?? 0,
      hint: "داخل الكليات",
      icon: <GraduationCap aria-hidden="true" />,
    },
    {
      id: "levels",
      label: "المستويات",
      value: overview?.levels ?? 0,
      hint: "داخل التخصصات",
      icon: <Rows3 aria-hidden="true" />,
    },
    {
      id: "cohorts",
      label: "الدفعات",
      value: overview?.cohorts ?? 0,
      hint: "مرتبطة بالمستويات",
      icon: <UsersRound aria-hidden="true" />,
    },
    {
      id: "sections",
      label: "الشعب",
      value: overview?.sections ?? 0,
      hint: "داخل الدفعات",
      icon: <Grid2x2 aria-hidden="true" />,
    },
    {
      id: "academicYears",
      label: "السنوات الأكاديمية",
      value: overview?.academicYears ?? 0,
      hint: "بتواريخ فعلية",
      icon: <CalendarDays aria-hidden="true" />,
    },
    {
      id: "semesters",
      label: "الفصول الدراسية",
      value: overview?.semesters ?? 0,
      hint: "داخل السنوات",
      icon: <CalendarRange aria-hidden="true" />,
    },
    {
      id: "courses",
      label: "المقررات",
      value: coursesOverview?.courses ?? 0,
      hint: "معرّفة في قاعدة البيانات",
      icon: <BookOpen aria-hidden="true" />,
    },
    {
      id: "offerings",
      label: "الطرح الأكاديمي",
      value: coursesOverview?.offerings ?? 0,
      hint: "مطروحة لسنة وفصل",
      icon: <ClipboardList aria-hidden="true" />,
    },
    {
      id: "schedules",
      label: "الحصص الأسبوعية",
      value: schedulesOverview?.schedules ?? 0,
      hint: "في الجداول الأسبوعية",
      icon: <CalendarClock aria-hidden="true" />,
    },
    {
      id: "lectures",
      label: "المحاضرات",
      value: schedulesOverview?.lectures ?? 0,
      hint: "مؤرّخة بتواريخ فعلية",
      icon: <CalendarCheck aria-hidden="true" />,
    },
    {
      id: "announcements",
      label: "الإعلانات",
      value: announcementsOverview?.total ?? 0,
      hint: "مسودات ومنشورة ومؤرشفة",
      icon: <Newspaper aria-hidden="true" />,
    },
    {
      id: "announcementsPublished",
      label: "الإعلانات المنشورة",
      value: announcementsOverview?.published ?? 0,
      hint: "ظاهرة وفق النافذة الزمنية",
      icon: <Megaphone aria-hidden="true" />,
    },
    {
      id: "resources",
      label: "مواد المكتبة",
      value: resourcesOverview?.active ?? 0,
      hint: "نشطة في المكتبة الإلكترونية",
      icon: <Library aria-hidden="true" />,
    },
    {
      id: "exams",
      label: "الاختبارات",
      value: examsOverview?.upcoming ?? 0,
      hint: "مجدولة قادمة ضمن نطاقك",
      icon: <ClipboardCheck aria-hidden="true" />,
    },
    {
      id: "calendar",
      label: "أحداث التقويم",
      value: calendarOverview?.published ?? 0,
      hint: "منشورة وظاهرة ضمن نطاقك",
      icon: <CalendarPlus aria-hidden="true" />,
    },
  ];

  const managementAreas: ManagementArea[] = [
    {
      href: "/admin/universities",
      label: "الجامعات",
      description: "إضافة الجامعات وتعديلها وأرشفتها.",
      count: overview?.universities ?? null,
      countLabel: "جامعة",
      icon: <Building aria-hidden="true" />,
    },
    {
      href: "/admin/colleges",
      label: "الكليات",
      description: "الكليات التابعة لكل جامعة.",
      count: overview?.colleges ?? null,
      countLabel: "كلية",
      icon: <School aria-hidden="true" />,
    },
    {
      href: "/admin/departments",
      label: "الأقسام",
      description: "أقسام الكليات الاختيارية.",
      count: overview?.departments ?? null,
      countLabel: "قسم",
      icon: <Network aria-hidden="true" />,
    },
    {
      href: "/admin/majors",
      label: "التخصصات",
      description: "التخصصات وربطها بالكليات والأقسام.",
      count: overview?.majors ?? null,
      countLabel: "تخصص",
      icon: <GraduationCap aria-hidden="true" />,
    },
    {
      href: "/admin/levels",
      label: "المستويات",
      description: "المستويات الدراسية وترتيبها.",
      count: overview?.levels ?? null,
      countLabel: "مستوى",
      icon: <Rows3 aria-hidden="true" />,
    },
    {
      href: "/admin/cohorts",
      label: "الدفعات",
      description: "دفعات كل مستوى.",
      count: overview?.cohorts ?? null,
      countLabel: "دفعة",
      icon: <UsersRound aria-hidden="true" />,
    },
    {
      href: "/admin/sections",
      label: "الشعب",
      description: "الشعب داخل الدفعات.",
      count: overview?.sections ?? null,
      countLabel: "شعبة",
      icon: <Grid2x2 aria-hidden="true" />,
    },
    {
      href: "/admin/academic-years",
      label: "السنوات الأكاديمية",
      description: "السنوات وتواريخها وحالاتها.",
      count: overview?.academicYears ?? null,
      countLabel: "سنة",
      icon: <CalendarDays aria-hidden="true" />,
    },
    {
      href: "/admin/semesters",
      label: "الفصول الدراسية",
      description: "الفصول داخل السنوات الأكاديمية.",
      count: overview?.semesters ?? null,
      countLabel: "فصل",
      icon: <CalendarRange aria-hidden="true" />,
    },
    {
      href: "/admin/courses",
      label: "المقررات",
      description: "تعريف المقررات وربطها بالتخصصات والمستويات.",
      count: coursesOverview?.courses ?? null,
      countLabel: "مقرر",
      icon: <BookOpen aria-hidden="true" />,
    },
    {
      href: "/admin/course-offerings",
      label: "الطرح الأكاديمي",
      description: "طرح المقررات للسنة والفصل والتخصص والمستوى والدفعة والشعبة.",
      count: coursesOverview?.offerings ?? null,
      countLabel: "طرح",
      icon: <ClipboardList aria-hidden="true" />,
    },
    {
      href: "/admin/schedules",
      label: "الجداول الأسبوعية",
      description: "حصص متكررة لكل طرح: اليوم والوقت والقاعة ونوع الحصة.",
      count: schedulesOverview?.schedules ?? null,
      countLabel: "حصة",
      icon: <CalendarClock aria-hidden="true" />,
    },
    {
      href: "/admin/lectures",
      label: "المحاضرات",
      description: "محاضرات مؤرّخة لكل طرح، مع ربط اختياري بحصة أسبوعية.",
      count: schedulesOverview?.lectures ?? null,
      countLabel: "محاضرة",
      icon: <CalendarCheck aria-hidden="true" />,
    },
    {
      href: "/admin/announcements",
      label: "الإعلانات",
      description: "إعلانات الجامعة وجمهورها المستهدف ونشرها.",
      count: announcementsOverview?.total ?? null,
      countLabel: "إعلان",
      icon: <Newspaper aria-hidden="true" />,
    },
    {
      href: "/admin/resources",
      label: "المكتبة الإلكترونية",
      description: "رفع المواد وتصنيفها وربطها بالنطاق الأكاديمي وتنزيلها بأمان.",
      count: resourcesOverview?.total ?? null,
      countLabel: "مورد",
      icon: <Library aria-hidden="true" />,
    },
    {
      href: "/admin/exams",
      label: "الاختبارات",
      description: "مواعيد الاختبارات المرتبطة بالطرح مع تنبيهات تعارض غير حاجزة.",
      count: examsOverview?.total ?? null,
      countLabel: "اختبار",
      icon: <ClipboardCheck aria-hidden="true" />,
    },
    {
      href: "/admin/calendar",
      label: "التقويم الأكاديمي",
      description: "أحداث الفصل والإجازات والاختبارات والتسجيل مع نشر مستقل.",
      count: calendarOverview?.total ?? null,
      countLabel: "حدث",
      icon: <CalendarPlus aria-hidden="true" />,
    },
    {
      href: "/admin/students",
      label: "الطلاب",
      description: "حسابات الطلاب وانتسابهم الأكاديمي وسجلهم التاريخي.",
      count: studentsOverview?.total ?? null,
      countLabel: "طالب",
      icon: <Users aria-hidden="true" />,
    },
    {
      href: "/admin/delegates",
      label: "المندوبون",
      description: "المندوبون ونطاقات تكليفهم ومددهم وحالاتهم.",
      count: delegatesOverview?.total ?? null,
      countLabel: "تكليف",
      icon: <Megaphone aria-hidden="true" />,
    },
    {
      href: "/admin/roles",
      label: "الأدوار والصلاحيات",
      description: "الأدوار المعرّفة ومصفوفة الصلاحيات وإسنادات الأدوار.",
      count: rolesCount,
      countLabel: "دور",
      icon: <ShieldCheck aria-hidden="true" />,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="لوحة الإدارة"
        description="نظرة عامة على الهيكل الأكاديمي. الإحصاءات الأكاديمية مستمدة مباشرة من قاعدة البيانات."
        breadcrumbs={[{ label: "الرئيسية", href: "/" }, { label: "لوحة الإدارة" }]}
        meta={
          <StatusBadge tone="info" icon={<ShieldCheck aria-hidden="true" />}>
            {roleLabel}
          </StatusBadge>
        }
      />

      {snapshot ? (
        <Alert tone="success" title="متصل بقاعدة البيانات">
          تُقرأ الإحصاءات الأكاديمية وفق صلاحياتك ونطاقك (RLS). لا تظهر إلا السجلات المسموح بها.
        </Alert>
      ) : (
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات؛ تظهر الإحصاءات الأكاديمية بأصفار. تأكّد من متغيرات
          البيئة العامة ثم أعد المحاولة.
        </Alert>
      )}

      <section aria-labelledby="admin-stats" className="flex flex-col gap-3">
        <h2 id="admin-stats" className="text-lg font-bold text-foreground">
          إحصاءات الهيكل الأكاديمي
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {academicStats.map((stat) => (
            <StatCard
              key={stat.id}
              label={stat.label}
              value={formatNumber(stat.value)}
              hint={stat.hint}
              icon={stat.icon}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="admin-areas" className="flex flex-col gap-3">
        <h2 id="admin-areas" className="text-lg font-bold text-foreground">
          أقسام الإدارة
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {managementAreas.map((area) => (
            <li key={area.href}>
              <Link
                href={area.href}
                className="flex h-full items-start gap-3 rounded-[var(--radius-card)] border border-border bg-card p-4 shadow-card transition-colors hover:border-accent/40 hover:bg-muted/40"
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100 [&>svg]:size-5"
                >
                  {area.icon}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{area.label}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {area.count === null
                        ? "قيد الربط"
                        : `${formatNumber(area.count)} ${area.countLabel}`}
                    </span>
                  </span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {area.description}
                  </span>
                </span>
                <ArrowLeft className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {canReadAudit && (
        <DataCard
          title="سجل العمليات"
          description="أحدث العمليات الإدارية المسجّلة تلقائياً ضمن نطاقك."
          actions={
            <Button href="/admin/audit-logs" variant="outline" size="sm" icon={<ScrollText />}>
              عرض السجل الكامل
            </Button>
          }
          flush
        >
          {auditResult && auditResult.status === "ok" ? (
            auditResult.entries.length > 0 ? (
              <AuditLogTable entries={auditResult.entries} />
            ) : (
              <EmptyState
                icon={<ScrollText />}
                title="لا توجد عمليات مسجّلة"
                description="ستظهر هنا كل عملية إدارية (إضافة/تعديل/أرشفة/تكليف) فور تنفيذها."
              />
            )
          ) : (
            <div className="p-5">
              <Alert tone="danger" title="تعذّر قراءة السجل">
                {auditResult?.status === "error"
                  ? "تعذّر قراءة السجل حالياً. حاول مرة أخرى."
                  : "خدمة البيانات غير مهيأة."}
              </Alert>
            </div>
          )}
        </DataCard>
      )}

      <section aria-labelledby="admin-system-info" className="flex flex-col gap-3">
        <h2 id="admin-system-info" className="text-lg font-bold text-foreground">
          معلومات النظام وحقوق التطوير
        </h2>
        <Card>
          <CardHeader>
            <CardTitle level={3}>{productIdentity.footerAttribution}</CardTitle>
            <CardDescription>
              هوية المنتج وبيانات البناء وشركة التطوير. البيانات عامة ولا تتضمن أسراراً أو صلاحيات.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">اسم المنتج</dt>
                <dd className="text-sm font-medium text-foreground">{productIdentity.name}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">الاسم بالإنجليزية</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.englishName}
                </dd>
              </div>
              <div className="flex flex-col gap-1 lg:col-span-2">
                <dt className="text-xs text-muted-foreground">تصنيف المنتج</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.category}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">الإصدار</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.version}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">رقم البناء</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.buildNumber}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">تاريخ البناء</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.buildDate}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">تاريخ الإصدار</dt>
                <dd className="text-sm font-medium text-foreground">{productIdentity.releaseDate}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">الشركة المطورة</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.company.name}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-muted-foreground">المؤسس والمطور</dt>
                <dd className="text-sm font-medium text-foreground">{productIdentity.founder.name}</dd>
              </div>
              <div className="flex flex-col gap-1 lg:col-span-2">
                <dt className="text-xs text-muted-foreground">الإسناد الرسمي</dt>
                <dd dir="ltr" className="text-sm font-medium text-foreground">
                  {productIdentity.attribution} · {productIdentity.developerCredit}
                </dd>
              </div>
            </dl>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {productIdentity.company.role}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <span dir="ltr">{productIdentity.copyright}</span>
              <span aria-hidden="true">·</span>
              <span>التواصل الرسمي:</span>
              <a
                href={productIdentity.contact.phoneHref}
                dir="ltr"
                className="rounded text-sm font-medium text-accent transition-colors hover:underline"
              >
                {productIdentity.contact.phone}
              </a>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
