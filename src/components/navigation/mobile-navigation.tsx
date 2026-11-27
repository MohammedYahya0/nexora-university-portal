"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MobileNavigationProps {
  children: ReactNode | ((close: () => void) => ReactNode);
  /** وصف القائمة لقارئات الشاشة */
  label: string;
  /** نص الزر على الشاشات الصغيرة */
  triggerLabel?: string;
  className?: string;
}

/**
 * لوحة تنقل منسدلة للشاشات الصغيرة.
 * تُغلق بالنقر خارجها وبمفتاح Escape.
 */
export function MobileNavigation({
  children,
  label,
  triggerLabel = "القائمة",
  className,
}: MobileNavigationProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={containerRef} className={cn("relative lg:hidden", className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-navigation-panel"
        className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Menu className="size-4" aria-hidden="true" />
        )}
        <span>{triggerLabel}</span>
      </button>

      {open && (
        <div
          id="mobile-navigation-panel"
          role="dialog"
          aria-label={label}
          className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-50 max-h-[70vh] overflow-y-auto rounded-[var(--radius-card)] border border-border bg-card p-3 shadow-overlay"
        >
          {typeof children === "function" ? children(close) : children}
        </div>
      )}
    </div>
  );
}
