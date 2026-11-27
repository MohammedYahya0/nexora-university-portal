import type { ReactNode } from "react";
import {
  CircleCheckBig,
  CircleDot,
  CircleX,
  Info,
  TriangleExclamationPoint,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "accent"
  | "primary";

const toneClasses: Record<StatusTone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  success: "bg-success-surface text-success-foreground border-transparent",
  warning: "bg-warning-surface text-warning-foreground border-transparent",
  danger: "bg-danger-surface text-danger-foreground border-transparent",
  info: "bg-info-surface text-info-foreground border-transparent",
  accent: "bg-accent-50 text-accent-800 border-transparent dark:bg-accent-900 dark:text-accent-100",
  primary: "bg-primary-50 text-primary-700 border-transparent dark:bg-primary-900 dark:text-primary-100",
};

/**
 * أيقونة افتراضية لكل حالة. الهدف ألا تعتمد الحالة على اللون وحده،
 * بل يرافقها شكل أو نص مفهوم.
 */
const toneIcons: Record<StatusTone, ReactNode> = {
  neutral: <CircleDot aria-hidden="true" />,
  success: <CircleCheckBig aria-hidden="true" />,
  warning: <TriangleExclamationPoint aria-hidden="true" />,
  danger: <CircleX aria-hidden="true" />,
  info: <Info aria-hidden="true" />,
  accent: <CircleDot aria-hidden="true" />,
  primary: <CircleDot aria-hidden="true" />,
};

export interface StatusBadgeProps {
  children: ReactNode;
  tone?: StatusTone;
  /** إخفاء الأيقونة عند الرغبة في شارة نصية فقط */
  withIcon?: boolean;
  icon?: ReactNode;
  className?: string;
  title?: string;
}

export function StatusBadge({
  children,
  tone = "neutral",
  withIcon = true,
  icon,
  className,
  title,
}: StatusBadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium [&>svg]:size-3.5",
        toneClasses[tone],
        className,
      )}
    >
      {withIcon && (icon ?? toneIcons[tone])}
      <span>{children}</span>
    </span>
  );
}

/** خريطة موحدة لحالة الحساب */
export const accountStatusTone: Record<string, StatusTone> = {
  active: "success",
  pending: "warning",
  suspended: "danger",
};

export const accountStatusLabel: Record<string, string> = {
  active: "نشط",
  pending: "بانتظار التفعيل",
  suspended: "موقوف",
};

/** خريطة موحدة لأولوية الإعلان */
export const priorityTone: Record<string, StatusTone> = {
  normal: "neutral",
  important: "warning",
  urgent: "danger",
};

/** خريطة موحدة لحالة الاختبار */
export const examStatusTone: Record<string, StatusTone> = {
  upcoming: "info",
  today: "danger",
  completed: "neutral",
};
