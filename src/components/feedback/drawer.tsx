"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useOverlay } from "@/lib/use-overlay";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** جهة الانفتاح. القيمة الافتراضية "start" أي يمين الشاشة في RTL */
  side?: "start" | "end";
  /** معرّف اللوحة — يُربط بزر الفتح عبر aria-controls */
  id?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  side = "start",
  id,
}: DrawerProps) {
  const containerRef = useOverlay({ open, onClose });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-[var(--overlay)]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={containerRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={cn(
          "absolute inset-y-0 flex w-full max-w-sm flex-col border-border bg-card shadow-overlay",
          side === "start" ? "start-0 border-e" : "end-0 border-s",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 id="drawer-title" className="text-base font-semibold text-foreground">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق اللوحة"
            className="flex size-9 items-center justify-center rounded-[var(--radius-control)] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
