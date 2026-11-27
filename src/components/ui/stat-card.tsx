import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "./card";

export interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  trend?: {
    direction: "up" | "down" | "flat";
    label: string;
  };
  className?: string;
}

const trendIcon = {
  up: <ArrowUpRight aria-hidden="true" />,
  down: <ArrowDownRight aria-hidden="true" />,
  flat: <Minus aria-hidden="true" />,
} as const;

const trendTone = {
  up: "text-success",
  down: "text-danger",
  flat: "text-muted-foreground",
} as const;

const trendText = {
  up: "ارتفاع",
  down: "انخفاض",
  flat: "مستقر",
} as const;

export function StatCard({ label, value, hint, icon, trend, className }: StatCardProps) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <span className="text-2xl font-bold tabular-nums text-foreground">{value}</span>
        </div>
        {icon && (
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-primary-50 text-primary-700 dark:bg-primary-900 dark:text-primary-100 [&>svg]:size-5"
          >
            {icon}
          </span>
        )}
      </div>

      {(hint || trend) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          {trend && (
            <span className={cn("inline-flex items-center gap-1 font-medium [&>svg]:size-3.5", trendTone[trend.direction])}>
              {trendIcon[trend.direction]}
              <span className="sr-only">{trendText[trend.direction]}: </span>
              {trend.label}
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      )}
    </Card>
  );
}
