"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import type { FormEvent } from "react";
import { Avatar } from "@/components/ui/avatar";
import { IconButton } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/input";
import { ThemeToggle } from "@/components/providers/theme-provider";
import { useToast } from "@/components/feedback/toast";
import { NotificationBell } from "./notification-bell";

export interface DashboardTopbarUser {
  name: string;
  roleLabel: string;
}

export interface DashboardTopbarProps {
  /** عنوان القسم الحالي */
  title: string;
  user: DashboardTopbarUser;
  onOpenMenu: () => void;
  /** هل قائمة التنقل المنسدلة مفتوحة الآن؟ يُستخدم في aria-expanded */
  menuOpen?: boolean;
  /** معرّف اللوحة المنسدلة — يُربط بالزر عبر aria-controls */
  menuControlsId?: string;
  notificationsHref: string;
  notificationsCount?: number;
  /** معرّف المستخدم لاشتراك Realtime وإعادة جلب العدد الحقيقي. */
  userId: string;
  profileHref: string;
}

export function DashboardTopbar({
  title,
  user,
  onOpenMenu,
  menuOpen = false,
  menuControlsId,
  notificationsHref,
  notificationsCount = 0,
  userId,
  profileHref,
}: DashboardTopbarProps) {
  const { toast } = useToast();

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    toast({
      title: "البحث غير مفعّل في هذه المرحلة",
      description: "البحث العام غير متاح حالياً في لوحات التحكم.",
      tone: "info",
    });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <IconButton
          label="فتح قائمة التنقل"
          onClick={onOpenMenu}
          aria-expanded={menuOpen}
          aria-controls={menuControlsId}
          className="lg:hidden"
          variant="outline"
        >
          <Menu className="size-5" aria-hidden="true" />
        </IconButton>

        {/* عنوان المساحة الحالية — ليس عنوان الصفحة، لتجنّب تكرار h1 */}
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground sm:text-base">
          {title}
        </p>

        {/* البحث — نموذج حقيقي يستجيب، لكنه لا يستعلم من بيانات حقيقية */}
        <form
          role="search"
          onSubmit={handleSearch}
          className="hidden max-w-xs flex-1 sm:block lg:max-w-sm"
        >
          <label htmlFor="dashboard-search" className="sr-only">
            البحث في المنصة
          </label>
          <SearchInput
            id="dashboard-search"
            name="q"
            placeholder="ابحث عن مقرر أو إعلان…"
            aria-label="البحث في المنصة"
          />
        </form>

        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle size="sm" />

          <NotificationBell
            userId={userId}
            href={notificationsHref}
            initialCount={notificationsCount}
          />

          <Link
            href={profileHref}
            className="flex items-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-2 py-1.5 transition-colors hover:bg-muted"
            title="الملف الشخصي"
          >
            <Avatar name={user.name} size="sm" />
            <span className="hidden min-w-0 flex-col leading-tight sm:flex">
              <span className="max-w-32 truncate text-xs font-semibold text-foreground">
                {user.name}
              </span>
              <span className="max-w-32 truncate text-[11px] text-muted-foreground">
                {user.roleLabel}
              </span>
            </span>
            <span className="sr-only">الملف الشخصي</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
