"use client";

import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, MouseEventHandler, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "accent"
  | "outline"
  | "ghost"
  | "subtle"
  | "danger";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-600 active:bg-primary-800 shadow-card",
  accent:
    "bg-accent text-accent-foreground hover:bg-accent-600 active:bg-accent-700 shadow-card",
  outline:
    "border border-border bg-card text-foreground hover:bg-muted active:bg-muted",
  ghost: "bg-transparent text-foreground hover:bg-muted active:bg-muted",
  subtle: "bg-muted text-foreground hover:bg-border active:bg-border",
  danger: "bg-danger text-white hover:opacity-90 active:opacity-95 shadow-card",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm gap-1.5 rounded-[var(--radius-control)]",
  md: "h-10 px-4 text-sm gap-2 rounded-[var(--radius-control)]",
  lg: "h-12 px-6 text-base gap-2.5 rounded-[var(--radius-control)]",
  icon: "h-10 w-10 justify-center rounded-[var(--radius-control)]",
};

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** عند تمريره يُرسم الرابط عبر next/link بدل زر عادي */
  href?: string;
  /** مؤشر تحميل — يعطّل الزر ويمنع النقر */
  loading?: boolean;
  icon?: ReactNode;
  iconPosition?: "start" | "end";
  fullWidth?: boolean;
  className?: string;
  children?: ReactNode;
}

const baseClasses =
  "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:pointer-events-none disabled:opacity-50";

export function Button({
  variant = "primary",
  size = "md",
  href,
  loading = false,
  icon,
  iconPosition = "start",
  fullWidth = false,
  className,
  children,
  disabled,
  type = "button",
  onClick,
  ...rest
}: ButtonProps) {
  const classes = cn(
    baseClasses,
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && "w-full",
    className,
  );

  const iconNode = loading ? (
    <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin" />
  ) : (
    icon && <span className="shrink-0 [&>svg]:size-4">{icon}</span>
  );

  const content = (
    <>
      {iconPosition === "start" && iconNode}
      {children && <span>{children}</span>}
      {iconPosition === "end" && iconNode}
    </>
  );

  if (href && !disabled && !loading) {
    return (
      <Link
        href={href}
        className={classes}
        aria-label={rest["aria-label"]}
        title={rest.title}
        onClick={onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={onClick}
      {...rest}
    >
      {content}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonProps, "size" | "children" | "icon"> {
  /** وصف إلزامي للوصول — يظهر لقارئات الشاشة */
  label: string;
  children: ReactNode;
}

export function IconButton({ label, className, variant = "ghost", ...rest }: IconButtonProps) {
  return (
    <Button
      size="icon"
      variant={variant}
      aria-label={label}
      title={label}
      className={className}
      {...rest}
    >
      {rest.children}
    </Button>
  );
}

export interface ButtonGroupProps {
  children: ReactNode;
  className?: string;
  /** وصف المجموعة لقارئات الشاشة */
  label: string;
}

export function ButtonGroup({ children, className, label }: ButtonGroupProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-control)] border border-border bg-card p-1",
        className,
      )}
    >
      {children}
    </div>
  );
}
