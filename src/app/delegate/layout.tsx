import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  LayoutDashboard,
  Library,
  Megaphone,
} from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { StatusBadge } from "@/components/ui/status-badge";
import { LogoutButton } from "@/features/auth/logout-button";
import { getCurrentProfile, getCurrentUser, getViewerContext } from "@/lib/auth";
import { areaRoleLabel, canAccessArea, resolveLandingPath } from "@/lib/auth/access";
import { delegateScopeInfo } from "@/lib/delegate-scope";
import { loadAcademicSnapshot } from "@/lib/data/academic";

/**
 * تخطيط مساحة المندوب.
 * نطاق التكليف يُبنى من تكليفات المندوب السارية وأسماء الهيكل الأكاديمي
 * المقروءة عبر RLS. فحص حقيقي: يتطلب جلسة ودور مندوب سارٍ.
 */
// يقرأ هذا التخطيط الجلسة (cookies)، لذا يُعطَّل التحقق من التنقل الفوري.
export const instant = false;

export default async function DelegateLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirectTo=/delegate");

  const context = await getViewerContext();
  if (!canAccessArea(context, "delegate")) redirect(resolveLandingPath(context));

  const [profile, academic] = await Promise.all([getCurrentProfile(), loadAcademicSnapshot()]);
  const displayName = profile?.full_name ?? user.email ?? "مندوب";
  const roleLabel = areaRoleLabel(context, "delegate");
  const scope = academic ? delegateScopeInfo(context, academic) : null;
  const scopeLabel = scope?.label ?? "نطاق تكليف محدود";
  const scopeDetail = scope?.detail ?? "لا يمكن تحديد نطاق التكليف من السجلات المتاحة حالياً.";

  return (
    <DashboardLayout
      title="مساحة المندوب"
      user={{ name: displayName, roleLabel }}
      userId={user.id}
      notificationsHref="/notifications"
      profileHref="/delegate"
      nav={{
        title: "مساحة المندوب",
        subtitle: scopeLabel,
        items: [
          { href: "/delegate", label: "لوحة المندوب", icon: <LayoutDashboard />, exact: true },
          { href: "/delegate/schedules", label: "إدارة الجداول", icon: <CalendarDays /> },
          { href: "/delegate/announcements", label: "إدارة الإعلانات", icon: <Megaphone /> },
          { href: "/delegate/resources", label: "الملفات والمحاضرات", icon: <Library /> },
          { href: "/delegate/exams", label: "إدارة الاختبارات", icon: <ClipboardList /> },
          { href: "/notifications", label: "الإشعارات", icon: <Bell /> },
        ],
        footer: (
          <div className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-warning/30 bg-warning-surface p-3">
            <StatusBadge tone="warning">نطاق تكليف محدود</StatusBadge>
            <p className="text-[11px] leading-relaxed text-warning-foreground">{scopeDetail}</p>
            <p className="text-[11px] leading-relaxed text-warning-foreground">
              لا تملك صلاحية على الجامعة كاملة أو على كليات أخرى. RLS هو المصدر الموثوق للوصول.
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
