"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileNavigation } from "@/components/navigation/mobile-navigation";
import { ThemeToggle } from "@/components/providers/theme-provider";
import { cn } from "@/lib/utils";

interface PublicNavLink {
  href: string;
  label: string;
  exact?: boolean;
}

const PUBLIC_LINKS: PublicNavLink[] = [
  { href: "/", label: "الرئيسية", exact: true },
  { href: "/announcements", label: "الإعلانات" },
  { href: "/about", label: "عن المنصة" },
];

function useIsActive() {
  const pathname = usePathname();

  return (link: PublicNavLink) =>
    link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);
}

/** شعار نصي مؤقت قابل للاستبدال لاحقاً بشعار رسومي. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex items-center gap-2.5 rounded-[var(--radius-control)]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground"
      >
        <GraduationCap className="size-5" />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-base font-bold text-foreground">بوابتي الجامعية</span>
        <span className="truncate text-[11px] font-medium text-muted-foreground">
          University Portal
        </span>
      </span>
    </Link>
  );
}

export function PublicHeader() {
  const isActive = useIsActive();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo />

        <nav aria-label="التنقل العام" className="hidden flex-1 items-center gap-1 lg:flex">
          {PUBLIC_LINKS.map((link) => {
            const active = isActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ms-auto flex items-center gap-2 lg:ms-0">
          <ThemeToggle size="sm" />

          <div className="hidden items-center gap-2 sm:flex">
            <Button href="/login" variant="outline" size="sm">
              تسجيل الدخول
            </Button>
            <Button href="/register" variant="accent" size="sm">
              إنشاء حساب
            </Button>
          </div>

          <MobileNavigation label="قائمة التنقل العامة" triggerLabel="القائمة">
            {(close) => (
              <nav aria-label="التنقل العام للهاتف" className="flex flex-col gap-1">
                {PUBLIC_LINKS.map((link) => {
                  const active = isActive(link);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      {link.label}
                    </Link>
                  );
                })}

                <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3 sm:hidden">
                  <Button href="/login" variant="outline" onClick={close} fullWidth>
                    تسجيل الدخول
                  </Button>
                  <Button href="/register" variant="accent" onClick={close} fullWidth>
                    إنشاء حساب
                  </Button>
                </div>
              </nav>
            )}
          </MobileNavigation>
        </div>
      </div>
    </header>
  );
}
