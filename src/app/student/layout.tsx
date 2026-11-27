import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  LayoutDashboard,
  Library,
  Megaphone,
  UserRound,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { StatusBadge } from "@/components/ui/status-badge";
import { LogoutButton } from "@/features/auth/logout-button";
import { getCurrentProfile, getCurrentUser, getViewerContext } from "@/lib/auth";
import { areaRoleLabel, canAccessArea, resolveLandingPath } from "@/lib/auth/access";
import { loadAcademicSnapshot, mapLevels, mapMajors } from "@/lib/data/academic";
import { isActiveAssignment } from "@/lib/permissions";

/**
 * تخطيط مساحة الطالب.
 * فحص حقيقي: يتطلب جلسة ودور طالب سارٍ. العنوان الفرعي يُبنى من تكليف
 * الطالب والهيكل الأكاديمي الحقيقي، ولا من طبقة البيانات التجريبية.
 */
// يقرأ هذا التخطيط الجلسة (cookies)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/student");

  const context = await getViewerContext();
  if (!canAccessArea(context, "student")) redirect(resolveLandingPath(context));

  const [profile, academic] = await Promise.all([getCurrentProfile(), loadAcademicSnapshot()]);
  const displayName = profile?.full_name ?? user.email ?? "طالب";
  const roleLabel = areaRoleLabel(context, "student");

  const assignment = context?.assignments.find(
    (item) => item.roleKey === "student" && isActiveAssignment(item),
  );
  const levelName =
    academic && assignment?.levelId
      ? (mapLevels(academic).find((level) => level.id === assignment.levelId)?.name ?? null)
      : null;
  const majorName =
    academic && assignment?.majorId
      ? (mapMajors(academic).find((major) => major.id === assignment.majorId)?.name ?? null)
      : null;
  const subtitle = [levelName, majorName].filter(Boolean).join(" — ") || "مساحة الطالب";

  return (
    <DashboardLayout
      title="مساحة الطالب"
      user={{ name: displayName, roleLabel }}
      userId={user.id}
      notificationsHref="/notifications"
      profileHref="/student/profile"
      nav={{
        title: "مساحة الطالب",
        subtitle,
        items: [
          {
            href: "/student",
            label: "لوحة الطالب",
            icon: <LayoutDashboard />,
            exact: true,
          },
          { href: "/student/schedule", label: "الجدول الدراسي", icon: <CalendarDays /> },
          { href: "/student/courses", label: "المقررات", icon: <BookOpen /> },
          { href: "/student/library", label: "مكتبة الملفات", icon: <Library /> },
          { href: "/student/announcements", label: "الإعلانات", icon: <Megaphone /> },
          { href: "/student/exams", label: "الاختبارات", icon: <ClipboardList /> },
          { href: "/student/calendar", label: "التقويم الأكاديمي", icon: <CalendarRange /> },
          { href: "/notifications", label: "الإشعارات", icon: <Bell /> },
          { href: "/student/profile", label: "الملف الشخصي", icon: <UserRound /> },
        ],
        footer: (
          <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-border bg-muted/50 p-3">
            <StatusBadge tone="neutral" withIcon={false}>
              بيانات حقيقية
            </StatusBadge>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              تُقرأ البيانات من سجلات الجامعة وفق انتسابك وسياسات الوصول. الإشعارات تأتي من
              سجلات حقيقية، وإشعارات Push الخارجية تحتاج تهيئة منفصلة.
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
