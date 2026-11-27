"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CircleCheckBig, CircleX, Info, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ToastTone = "info" | "success" | "danger";

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastRecord extends ToastInput {
  id: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneClasses: Record<ToastTone, string> = {
  info: "border-info/30 bg-info-surface text-info-foreground",
  success: "border-success/30 bg-success-surface text-success-foreground",
  danger: "border-danger/30 bg-danger-surface text-danger-foreground",
};

const toneIcons: Record<ToastTone, ReactNode> = {
  info: <Info aria-hidden="true" />,
  success: <CircleCheckBig aria-hidden="true" />,
  danger: <CircleX aria-hidden="true" />,
};

const AUTO_DISMISS_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastRecord[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const record: ToastRecord = { ...input, tone: input.tone ?? "info", id };

      setItems((current) => [...current, record]);
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* منطقة الإشعارات: حيّة لقارئات الشاشة */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:start-4 sm:items-start"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3 shadow-raised",
              toneClasses[item.tone],
            )}
          >
            <span className="mt-0.5 shrink-0 [&>svg]:size-5">{toneIcons[item.tone]}</span>

            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="text-sm font-semibold">{item.title}</p>
              {item.description && (
                <p className="text-sm leading-relaxed">{item.description}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="إغلاق الإشعار"
              className="flex size-7 shrink-0 items-center justify-center rounded-[var(--radius-control)] transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * استخدام نظام الإشعارات. يجب أن يكون المكوّن داخل ToastProvider.
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast يجب أن يُستخدم داخل ToastProvider");
  }

  return context;
}
