import { createElement, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { headingTag, type HeadingLevel } from "@/lib/heading";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  /** مستوى الظل: مسطّح أو بارز */
  elevation?: "flat" | "raised";
}

export function Card({ children, className, elevation = "flat", ...rest }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-border bg-card text-card-foreground",
        elevation === "flat" ? "shadow-card" : "shadow-raised",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardSectionProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
  className?: string;
  /**
   * مستوى العنوان الهرمي. الافتراضي `3` (عنوان بطاقة داخل قسم).
   * استخدم `2` عندما تكون البطاقة قسماً مباشراً على مستوى الصفحة تحت `h1`.
   */
  level?: HeadingLevel;
}

export function CardHeader({ children, className, ...rest }: CardSectionProps) {
  return (
    <div
      className={cn("flex flex-col gap-1 border-b border-border px-5 py-4", className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardTitle({ children, className, level = 3, ...rest }: CardTitleProps) {
  return createElement(
    headingTag(level),
    { className: cn("text-base font-semibold text-foreground", className), ...rest },
    children,
  );
}

export function CardDescription({ children, className, ...rest }: CardSectionProps) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)} {...rest}>
      {children}
    </p>
  );
}

export function CardContent({ children, className, ...rest }: CardSectionProps) {
  return (
    <div className={cn("px-5 py-4", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className, ...rest }: CardSectionProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 border-t border-border px-5 py-3",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
