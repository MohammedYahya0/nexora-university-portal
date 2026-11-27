import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { HeadingLevel } from "@/lib/heading";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";

export interface DataCardProps {
  title: string;
  description?: string;
  /** أزرار أو عناصر تحكم في رأس البطاقة */
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** يجعل جسم البطاقة بلا حشو داخلي (للجداول والقوائم) */
  flush?: boolean;
  id?: string;
  /**
   * مستوى عنوان البطاقة. الافتراضي `2` لأن البطاقة قسم مباشر على مستوى
   * الصفحة تحت عنوان الصفحة `h1`.
   */
  titleLevel?: HeadingLevel;
}

/**
 * بطاقة محتوى موحّدة الاستخدام في اللوحات.
 * لا تعتمد على بيانات داخلية — كل شيء يُمرَّر من الخارج.
 */
export function DataCard({
  title,
  description,
  actions,
  children,
  footer,
  className,
  flush = false,
  id,
  titleLevel = 2,
}: DataCardProps) {
  const titleId = id ? `${id}-title` : undefined;

  return (
    <Card className={className} aria-labelledby={titleId}>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle id={titleId} level={titleLevel}>
            {title}
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </CardHeader>

      <CardContent className={cn(flush && "p-0")}>{children}</CardContent>

      {footer && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
          {footer}
        </div>
      )}
    </Card>
  );
}
