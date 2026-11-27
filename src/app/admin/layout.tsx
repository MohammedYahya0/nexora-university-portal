import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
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
  LayoutDashboard,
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
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { StatusBadge } from "@/components/ui/status-badge";
import { LogoutButton } from "@/features/auth/logout-button";
import { getCurrentProfile, getCurrentUser, getViewerContext } from "@/lib/auth";
import {
  areaRoleLabel,
  canAccessArea,
  contextHasPermission,
  contextIsSystemAdmin,
  resolveLandingPath,
} from "@/lib/auth/access";

/**
 * تخطيط مساحة الإدارة.
 * فحص حقيقي: يتطلب جلسة، ودوراً إدارياً سارياً (مدير نظام/جامعة/كلية).
 * القرار النهائي يبقى لـRLS في قاعدة البيانات.
 */
// يقرأ هذا التخطيط الجلسة (cookies)، لذا يُعطَّل التحقق من التنقل الفوري ويبقى
// الحجب على الخادم — وفق دليل Next.js لمصادقة Cache Components.
export const instant = false;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/admin");

  const context = await getViewerContext();
  if (!canAccessArea(context, "admin")) redirect(resolveLandingPath(context));

  const profile = await getCurrentProfile();
  const displayName = profile?.full_name ?? user.email ?? "مستخدم";
  const roleLabel = areaRoleLabel(context, "admin");
  const canReadAudit =
    contextIsSystemAdmin(context) || contextHasPermission(context, "audit.read");

  return (
    <DashboardLayout
      title="لوحة الإدارة"
      user={{ name: displayName, roleLabel }}
      userId={user.id}
      notificationsHref="/notifications"
      profileHref="/admin/roles"
      nav={{
        title: "مساحة الإدارة",
        subtitle: `نطاق الإدارة: ${roleLabel}`,
        items: [
          { href: "/admin", label: "لوحة الإدارة", icon: <LayoutDashboard />, exact: true },
          { href: "/admin/universities", label: "الجامعات", icon: <Building /> },
          { href: "/admin/colleges", label: "الكليات", icon: <School /> },
          { href: "/admin/departments", label: "الأقسام", icon: <Network /> },
          { href: "/admin/majors", label: "التخصصات", icon: <GraduationCap /> },
          { href: "/admin/levels", label: "المستويات", icon: <Rows3 /> },
          { href: "/admin/cohorts", label: "الدفعات", icon: <UsersRound /> },
          { href: "/admin/sections", label: "الشعب", icon: <Grid2x2 /> },
          { href: "/admin/academic-years", label: "السنوات الأكاديمية", icon: <CalendarDays /> },
          { href: "/admin/semesters", label: "الفصول الدراسية", icon: <CalendarRange /> },
          { href: "/admin/courses", label: "المقررات", icon: <BookOpen /> },
          { href: "/admin/course-offerings", label: "الطرح الأكاديمي", icon: <ClipboardList /> },
          { href: "/admin/schedules", label: "الجداول الأسبوعية", icon: <CalendarClock /> },
          { href: "/admin/lectures", label: "المحاضرات", icon: <CalendarCheck /> },
          { href: "/admin/exams", label: "الاختبارات", icon: <ClipboardCheck /> },
          { href: "/admin/calendar", label: "التقويم الأكاديمي", icon: <CalendarPlus /> },
          { href: "/admin/announcements", label: "الإعلانات", icon: <Newspaper /> },
          { href: "/admin/resources", label: "المكتبة الإلكترونية", icon: <Library /> },
          { href: "/admin/students", label: "الطلاب", icon: <Users /> },
          { href: "/admin/delegates", label: "المندوبون", icon: <Megaphone /> },
          { href: "/admin/roles", label: "الأدوار والصلاحيات", icon: <ShieldCheck /> },
          { href: "/notifications", label: "الإشعارات", icon: <Bell /> },
          ...(canReadAudit
            ? [
                { href: "/admin/audit-logs", label: "سجل العمليات", icon: <ScrollText /> },
                { href: "/admin/notifications", label: "سجل الإشعارات", icon: <Bell /> },
              ]
            : []),
        ],
        footer: (
          <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-border bg-muted/50 p-3">
            <StatusBadge tone="info" icon={<ShieldCheck aria-hidden="true" />}>
              {roleLabel}
            </StatusBadge>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              الوصول محمي بمصادقة حقيقية وRLS. كل صفحات الإدارة متصلة بقاعدة البيانات، وسجل
              العمليات حقيقي ومقيّد بنطاقك (المهمة G).
            </p>
            <LogoutButton />
            <Link
              href="/"
              className="rounded text-[11px] font-medium text-accent transition-colors hover:underline"
            >
              العودة إلى الواجهة العامة
            </Link>
          </div>
        ),
      }}
    >
      {children}
    </DashboardLayout>
  );
}
