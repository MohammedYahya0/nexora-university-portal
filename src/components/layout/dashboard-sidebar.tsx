"use client";

import Link from "next/link";
import { GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { NavItem } from "@/components/navigation/nav-item";
import { cn } from "@/lib/utils";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
  description?: string;
  exact?: boolean;
}

export interface DashboardNavConfig {
  /** عنوان المساحة، مثال: مساحة الطالب */
  title: string;
  /** سطر توضيحي، مثال: النطاق الأكاديمي الحالي */
  subtitle?: string;
  items: DashboardNavItem[];
  /** محتوى أسفل القائمة (مثال: شارة نطاق التكليف) */
  footer?: ReactNode;
}

export interface DashboardSidebarProps {
  nav: DashboardNavConfig;
  /** يُستدعى بعد النقر — يُستخدم لإغلاق لوحة الهاتف */
  onNavigate?: () => void;
  className?: string;
}

/**
 * قائمة جانبية للوحات. لا تحتوي على بيانات داخلية؛ تُمرَّر عناصرها من التخطيط.
 */
export function DashboardSidebar({ nav, onNavigate, className }: DashboardSidebarProps) {
  return (
    <div className={cn("flex h-full flex-col gap-4", className)}>
      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center gap-2.5 rounded-[var(--radius-control)]"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground"
        >
          <GraduationCap className="size-5" />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm font-bold text-foreground">بوابتي الجامعية</span>
          <span className="truncate text-[11px] font-medium text-muted-foreground">
            University Portal
          </span>
        </span>
      </Link>

      <div className="rounded-[var(--radius-control)] bg-muted px-3 py-2.5">
        <p className="text-xs font-semibold text-foreground">{nav.title}</p>
        {nav.subtitle && (
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            {nav.subtitle}
          </p>
        )}
      </div>

      <nav aria-label={nav.title} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto scrollbar-thin">
        {nav.items.map((item) => (
          <NavItem
            key={item.href}
            href={item.href}
            label={item.label}
            icon={item.icon}
            badge={item.badge}
            description={item.description}
            exact={item.exact}
            onNavigate={onNavigate}
          />
        ))}
      </nav>

      {nav.footer && <div className="shrink-0">{nav.footer}</div>}
    </div>
  );
}
