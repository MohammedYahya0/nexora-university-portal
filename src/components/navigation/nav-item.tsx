"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface NavItemProps {
  href: string;
  label: string;
  icon?: ReactNode;
  /** عند غيابه يُحسب التفعيل من المسار الحالي */
  active?: boolean;
  badge?: ReactNode;
  description?: string;
  variant?: "sidebar" | "topbar";
  /** يُستدعى بعد النقر (مثلاً لإغلاق قائمة الهاتف) */
  onNavigate?: () => void;
  /** مطابقة دقيقة للمسار بدل مطابقة البداية */
  exact?: boolean;
}

export function NavItem({
  href,
  label,
  icon,
  active,
  badge,
  description,
  variant = "sidebar",
  onNavigate,
  exact = false,
}: NavItemProps) {
  const pathname = usePathname();

  const isActive =
    active ??
    (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-control)] text-sm font-medium transition-colors",
        variant === "sidebar" ? "px-3 py-2.5" : "px-3 py-2",
        isActive
          ? "bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {icon && (
        <span aria-hidden="true" className="shrink-0 [&>svg]:size-[18px]">
          {icon}
        </span>
      )}

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{label}</span>
        {description && (
          <span className="truncate text-xs font-normal text-muted-foreground">
            {description}
          </span>
        )}
      </span>

      {badge && <span className="shrink-0">{badge}</span>}
    </Link>
  );
}
