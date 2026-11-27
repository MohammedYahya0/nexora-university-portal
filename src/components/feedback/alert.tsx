import type { ReactNode } from "react";
import { CircleCheckBig, CircleX, Info, TriangleExclamationPoint } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertTone = "info" | "success" | "warning" | "danger";

const toneClasses: Record<AlertTone, string> = {
  info: "border-info/30 bg-info-surface text-info-foreground",
  success: "border-success/30 bg-success-surface text-success-foreground",
  warning: "border-warning/30 bg-warning-surface text-warning-foreground",
  danger: "border-danger/30 bg-danger-surface text-danger-foreground",
};

const toneIcons: Record<AlertTone, ReactNode> = {
  info: <Info aria-hidden="true" />,
  success: <CircleCheckBig aria-hidden="true" />,
  warning: <TriangleExclamationPoint aria-hidden="true" />,
  danger: <CircleX aria-hidden="true" />,
};

/** عناوين افتراضية تُعلن الحالة نصياً، لا باللون وحده */
const toneTitles: Record<AlertTone, string> = {
  info: "معلومة",
  success: "تم بنجاح",
  warning: "تنبيه",
  danger: "خطأ",
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  /** إجراء اختياري أسفل الرسالة */
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone = "info", title, children, action, className }: AlertProps) {
  const isUrgent = tone === "danger";

  return (
    <div
      role={isUrgent ? "alert" : "status"}
      aria-live={isUrgent ? "assertive" : "polite"}
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3",
        toneClasses[tone],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0 [&>svg]:size-5">{toneIcons[tone]}</span>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-semibold">{title ?? toneTitles[tone]}</p>
        {children && <div className="text-sm leading-relaxed">{children}</div>}
        {action && <div className="mt-1 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
