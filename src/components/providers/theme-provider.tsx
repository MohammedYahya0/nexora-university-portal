"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * مفتاح تفضيل العرض في التخزين المحلي.
 * يُخزَّن تفضيل العرض فقط (فاتح/داكن) ولا تُخزَّن أي بيانات حساسة.
 * السكربت المضمّن في `src/app/layout.tsx` يقرأ المفتاح نفسه قبل رسم الصفحة.
 */
export const THEME_STORAGE_KEY = "up-theme";

export type ThemeChoice = "light" | "dark";

function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  root.classList.toggle("dark", choice === "dark");
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // التخزين المحلي قد يكون معطّلاً — نتجاهل الخطأ ونكتفي بتغيير العرض
  }
}

/**
 * قراءة حالة الوضع الداكن من عنصر html مباشرة، مع الاشتراك في تغيّر الصنف
 * عبر MutationObserver. بهذه الطريقة تبقى حالة الزر مطابقة للوضع الفعلي
 * دون استدعاء setState داخل تأثير (effect).
 */
function subscribeToTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

/** أثناء العرض على الخادم وأول ترطيب نفترض الوضع الفاتح لتفادي عدم تطابق الترطيب. */
function getServerThemeSnapshot(): boolean {
  return false;
}

export interface ThemeToggleProps {
  className?: string;
  /** حجم الزر: عادي أو صغير للاستخدام داخل الشرائط المزدحمة */
  size?: "sm" | "md";
}

/**
 * زر تبديل الوضع الفاتح/الداكن.
 *
 * ملاحظة مهمة: القيمة الأولية على الخادم وأثناء الترطيب هي «فاتح» لتفادي
 * خطأ عدم تطابق الترطيب (hydration mismatch)، ثم تُقرأ الحالة الفعلية من
 * عنصر html بعد الترطيب عبر useSyncExternalStore.
 */
export function ThemeToggle({ className, size = "md" }: ThemeToggleProps) {
  const isDark = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const label = isDark ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن";

  return (
    <button
      type="button"
      onClick={() => applyTheme(isDark ? "light" : "dark")}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        size === "sm" ? "size-9" : "size-10",
        className,
      )}
    >
      {isDark ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
