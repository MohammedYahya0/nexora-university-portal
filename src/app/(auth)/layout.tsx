import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/providers/theme-provider";

/**
 * تخطيط صفحات المصادقة: لوحة تعريفية على الشاشات الكبيرة، ونموذج في المنتصف.
 * المصادقة متصلة بخدمة Supabase حقيقية؛ لا تُعرض ادعاءات تجريبية عنها هنا.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* اللوحة التعريفية */}
      <aside className="relative hidden flex-col justify-between bg-primary px-10 py-12 text-primary-foreground lg:flex lg:w-2/5">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-white/15"
          >
            <GraduationCap className="size-5" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-base font-bold">بوابتي الجامعية</span>
            <span className="text-[11px] opacity-80">University Portal</span>
          </span>
        </Link>

        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-bold leading-snug">جامعتك، معلوماتك، مستقبلك.</h2>
          <p className="max-w-sm text-sm leading-relaxed opacity-90">
            منصة عربية تجمع الجداول والمقررات والمحاضرات والملفات والإعلانات والاختبارات
            والتقويم الأكاديمي في مكان واحد.
          </p>

          <ul className="mt-2 flex flex-col gap-2.5 text-sm">
            {[
              "جدولك الدراسي اليومي والأسبوعي",
              "مكتبة محاضراتك وملفاتك",
              "إعلاناتك واختباراتك وتقويمك الأكاديمي",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs opacity-80">
          تسجيل الدخول آمن ومتصل بخدمة مصادقة حقيقية.
        </p>
      </aside>

      {/* منطقة النموذج */}
      <div className="flex flex-1 flex-col bg-background">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[var(--radius-control)] text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowRight className="size-4" aria-hidden="true" />
            العودة للرئيسية
          </Link>

          <div className="flex items-center gap-2 lg:hidden">
            <span
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-[var(--radius-control)] bg-primary text-primary-foreground"
            >
              <GraduationCap className="size-4" />
            </span>
            <span className="text-sm font-bold text-foreground">بوابتي الجامعية</span>
          </div>

          <ThemeToggle size="sm" />
        </header>

        <main id="main-content" className="flex flex-1 items-start justify-center px-4 py-10 sm:px-6 lg:items-center">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
