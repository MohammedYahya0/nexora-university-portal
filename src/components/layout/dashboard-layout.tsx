"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Drawer } from "@/components/feedback/drawer";
import { DashboardSidebar, type DashboardNavConfig } from "./dashboard-sidebar";
import { DashboardTopbar, type DashboardTopbarUser } from "./dashboard-topbar";

export interface DashboardLayoutProps {
  nav: DashboardNavConfig;
  /** عنوان القسم المعروض في الشريط العلوي */
  title: string;
  user: DashboardTopbarUser;
  notificationsHref: string;
  notificationsCount?: number;
  /** معرّف المستخدم للجرس الحيّ (Realtime + العدد من RPC). */
  userId: string;
  profileHref: string;
  children: ReactNode;
}

/**
 * تخطيط موحّد للوحات (طالب / مندوب / إدارة).
 * - شاشات كبيرة: قائمة جانبية ثابتة.
 * - شاشات صغيرة: القائمة داخل لوحة منسدلة تُفتح من الشريط العلوي.
 */
export function DashboardLayout({
  nav,
  title,
  user,
  notificationsHref,
  notificationsCount,
  userId,
  profileHref,
  children,
}: DashboardLayoutProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* القائمة الجانبية الثابتة للشاشات الكبيرة */}
      <aside className="hidden w-72 shrink-0 border-e border-border bg-card lg:block">
        <div className="sticky top-0 flex h-screen flex-col p-4">
          <DashboardSidebar nav={nav} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopbar
          title={title}
          user={user}
          onOpenMenu={() => setMenuOpen(true)}
          menuOpen={menuOpen}
          menuControlsId="dashboard-mobile-nav"
          notificationsHref={notificationsHref}
          notificationsCount={notificationsCount}
          userId={userId}
          profileHref={profileHref}
        />

        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* لوحة التنقل للشاشات الصغيرة */}
      <Drawer
        id="dashboard-mobile-nav"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={nav.title}
        side="start"
      >
        <DashboardSidebar nav={nav} onNavigate={() => setMenuOpen(false)} />
      </Drawer>
    </div>
  );
}
