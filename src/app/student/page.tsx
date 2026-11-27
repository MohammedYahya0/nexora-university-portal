import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Library,
  Megaphone,
} from "lucide-react";
import { Alert } from "@/components/feedback/alert";
import { EmptyState } from "@/components/feedback/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataCard } from "@/components/ui/data-card";
import { Avatar } from "@/components/ui/avatar";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { loadStudentPortal } from "@/lib/data/student-portal";
import { upcomingExams } from "@/lib/data/exams";
import { dayName, formatClock, formatDate } from "@/lib/format";
import { sessionTypeLabel } from "@/lib/status-labels";

// يقرأ هذا المسار الجلسة (عبر طبقة البيانات)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export const metadata: Metadata = {
  title: "لوحة الطالب",
  description: "ملخص جدولك ومقرراتك وإعلاناتك واختباراتك من بيانات الجامعة.",
};

export default async function StudentDashboardPage() {
  const data = await loadStudentPortal();

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="لوحة الطالب"
          breadcrumbs={[{ label: "مساحة الطالب", href: "/student" }, { label: "لوحة الطالب" }]}
        />
        <Alert tone="danger" title="خدمة البيانات غير مهيأة">
          تعذّر الاتصال بقاعدة البيانات. تأكّد من متغيرات البيئة العامة ثم أعد المحاولة.
        </Alert>
      </div>
    );
  }

  const { profile, affiliation, academicYearLabel, enrollment, offerings } = data;
  const todayIndex = new Date().getDay();
  const todaySlots = data.schedules
    .filter((slot) => slot.dayOfWeek === todayIndex)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const offeringById = new Map(offerings.map((offering) => [offering.id, offering]));
  const nextExams = upcomingExams(data.exams, new Date().toISOString().slice(0, 10)).slice(0, 3);

  const stats = [
    {
      label: "مقرراتي",
      value: String(data.courseItems.length),
      hint: "ضمن الانتساب الحالي",
      icon: <BookOpen aria-hidden="true" />,
    },
    {
      label: "حصص الأسبوع",
      value: String(data.schedules.length),
      hint: "حصص مجدولة",
      icon: <CalendarDays aria-hidden="true" />,
    },
    {
      label: "إعلانات منشورة",
      value: String(data.announcements.length),
      hint: "ضمن نطاقك",
      icon: <Megaphone aria-hidden="true" />,
    },
    {
      label: "اختبارات قادمة",
      value: String(nextExams.length),
      hint: "أقرب المواعيد",
      icon: <ClipboardList aria-hidden="true" />,
    },
  ];

  const affiliationRows = [
    { label: "الجامعة", value: affiliation.universityName },
    { label: "الكلية", value: affiliation.collegeName },
    { label: "التخصص", value: affiliation.majorName },
    { label: "المستوى", value: affiliation.levelName },
    { label: "الدفعة", value: affiliation.cohortName },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="لوحة الطالب"
        description="نظرة سريعة على يومك الدراسي ومقرراتك وآخر الإعلانات والاختبارات القادمة."
        breadcrumbs={[
          { label: "الرئيسية", href: "/" },
          { label: "مساحة الطالب", href: "/student" },
          { label: "لوحة الطالب" },
        ]}
        meta={
          <>
            <StatusBadge tone="primary" withIcon={false}>
              العام الأكاديمي <span className="dir-ltr">{academicYearLabel}</span>
            </StatusBadge>
            <StatusBadge tone="neutral" withIcon={false}>
              {affiliation.levelName}
            </StatusBadge>
          </>
        }
      />

      {!enrollment && (
        <Alert tone="warning" title="انتسابك الأكاديمي غير مفعّل">
          لم يُعتمد انتسابك الأكاديمي بعد، لذلك لا تظهر مقررات أو جداول مرتبطة بك. راجع إدارة
          الكلية. تبقى الإعلانات العامة المنشورة ضمن نطاقك ظاهرة.
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={profile.fullName} size="lg" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="text-lg font-bold text-foreground">{profile.fullName}</p>
              <p className="text-sm text-muted-foreground">
                أهلاً بك مجدداً. لديك{" "}
                <span className="font-semibold text-foreground">{todaySlots.length}</span> حصص اليوم
                و<span className="font-semibold text-foreground">{nextExams.length}</span> اختبارات
                قادمة.
              </p>
              {profile.studentNumber && (
                <p className="text-xs text-muted-foreground">
                  الرقم الجامعي:{" "}
                  <span className="dir-ltr font-medium text-foreground">{profile.studentNumber}</span>
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button href="/student/schedule" variant="accent" size="sm" icon={<CalendarDays />}>
                جدول اليوم
              </Button>
              <Button href="/notifications" variant="outline" size="sm" icon={<Bell />}>
                الإشعارات
              </Button>
            </div>
          </CardContent>
        </Card>

        <DataCard title="الانتساب الأكاديمي" description="من سجل الانتساب المعتمد.">
          <dl className="flex flex-col gap-2.5 text-sm">
            {affiliationRows.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                <dd className="text-end font-medium text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        </DataCard>
      </div>

      <section aria-labelledby="quick-stats" className="flex flex-col gap-3">
        <h2 id="quick-stats" className="text-lg font-bold text-foreground">
          مؤشرات سريعة
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <StatCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              hint={stat.hint}
              icon={stat.icon}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <DataCard
          title="جدول اليوم"
          description={`${dayName(todayIndex)} — ${formatDate(new Date().toISOString().slice(0, 10))}`}
          actions={
            <Button href="/student/schedule" variant="ghost" size="sm" icon={<ArrowLeft />} iconPosition="end">
              الأسبوع
            </Button>
          }
        >
          {todaySlots.length === 0 ? (
            <EmptyState
              icon={<CalendarDays />}
              title="لا حصص اليوم"
              description="لا توجد حصص مجدولة اليوم ضمن انتسابك. يمكنك مراجعة جدول الأسبوع الكامل."
            />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {todaySlots.map((slot) => {
                const offering = offeringById.get(slot.offeringId);
                return (
                  <li
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-muted/40 px-3 py-2.5"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {offering?.courseName ?? slot.offeringLabel}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {sessionTypeLabel(slot.sessionType)} · {slot.room ?? "قاعة لم تحدد"}
                      </span>
                    </span>
                    <span className="dir-ltr text-xs tabular-nums text-muted-foreground">
                      {formatClock(slot.startTime)} – {formatClock(slot.endTime)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </DataCard>

        <DataCard
          title="الاختبارات القادمة"
          description="أقرب الاختبارات المسجلة ضمن انتسابك."
          actions={
            <Button href="/student/exams" variant="ghost" size="sm" icon={<ArrowLeft />} iconPosition="end">
              الكل
            </Button>
          }
        >
          {nextExams.length === 0 ? (
            <EmptyState
              icon={<ClipboardList />}
              title="لا اختبارات قادمة"
              description="لا توجد اختبارات مجدولة حالياً ضمن انتسابك الأكاديمي."
            />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {nextExams.map((exam) => (
                <li
                  key={exam.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-border bg-muted/40 px-3 py-2.5"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {exam.title ?? `اختبار ${exam.typeLabel}`}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {exam.courseCode} — {exam.courseName}
                    </span>
                  </span>
                  <span className="dir-ltr text-xs tabular-nums text-muted-foreground">
                    {formatDate(exam.examDate)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DataCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DataCard
          title="أحدث الإعلانات"
          description="الإعلانات المنشورة ضمن نطاقك."
          actions={
            <Button
              href="/student/announcements"
              variant="ghost"
              size="sm"
              icon={<ArrowLeft />}
              iconPosition="end"
            >
              الكل
            </Button>
          }
        >
          {data.announcements.length === 0 ? (
            <EmptyState
              icon={<Megaphone />}
              title="لا إعلانات منشورة"
              description="ستظهر هنا الإعلانات المنشورة الموجّهة لانتسابك."
            />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {data.announcements.slice(0, 3).map((announcement) => (
                <li key={announcement.id} className="rounded-[var(--radius-control)] border border-border px-3 py-2.5">
                  <p className="text-sm font-semibold text-foreground">{announcement.title}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{announcement.body}</p>
                </li>
              ))}
            </ul>
          )}
        </DataCard>

        <DataCard
          title="أحدث الملفات"
          description="مواد المكتبة المتاحة لانتسابك."
          actions={
            <Button href="/student/library" variant="ghost" size="sm" icon={<ArrowLeft />} iconPosition="end">
              المكتبة
            </Button>
          }
        >
          {data.resources.length === 0 ? (
            <EmptyState
              icon={<Library />}
              title="لا ملفات متاحة"
              description="ستظهر هنا مواد المكتبة المضافة ضمن نطاقك الأكاديمي."
            />
          ) : (
            <ul className="flex flex-col gap-2.5">
              {data.resources.slice(0, 3).map((resource) => (
                <li key={resource.id} className="rounded-[var(--radius-control)] border border-border px-3 py-2.5">
                  <p className="text-sm font-semibold text-foreground">{resource.title}</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {resource.courseCode ?? "—"} · {resource.scopeSummary}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </DataCard>
      </div>

      <Card>
        <CardHeader>
          <CardTitle level={2}>وصول سريع</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { href: "/student/courses", label: "المقررات", icon: <BookOpen aria-hidden="true" /> },
              { href: "/student/library", label: "المكتبة", icon: <Library aria-hidden="true" /> },
              { href: "/student/exams", label: "الاختبارات", icon: <ClipboardList aria-hidden="true" /> },
              { href: "/student/announcements", label: "الإعلانات", icon: <Megaphone aria-hidden="true" /> },
            ].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 rounded-[var(--radius-control)] border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-accent/40 hover:bg-muted/50"
                >
                  <span aria-hidden="true" className="text-accent [&>svg]:size-5">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Alert tone="info" title="مصدر البيانات">
        تُعرض هذه المعلومات من سجلات الجامعة وفق انتسابك وسياسات الوصول. لا تُعرض أي بيانات
        تجريبية في مساحة الطالب.
      </Alert>
    </div>
  );
}
