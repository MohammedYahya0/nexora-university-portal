"use client";

import { useId, useState } from "react";
import { Eye, EyeOff, Search, X } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const fieldBaseClasses =
  "w-full rounded-[var(--radius-control)] border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60";

export const fieldBorderClasses = (invalid?: boolean) =>
  invalid ? "border-danger" : "border-input";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  className?: string;
  invalid?: boolean;
  /**
   * إجبار الاتجاه من اليسار لليمين. يُستخدم للبريد الإلكتروني
   * والروابط والأرقام ورموز المقررات داخل واجهة RTL.
   */
  ltr?: boolean;
  startIcon?: ReactNode;
  endSlot?: ReactNode;
}

export function Input({
  className,
  invalid = false,
  ltr = false,
  startIcon,
  endSlot,
  type = "text",
  dir,
  ...rest
}: InputProps) {
  return (
    <div className="relative flex items-center">
      {startIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute start-3 flex items-center text-muted-foreground [&>svg]:size-4"
        >
          {startIcon}
        </span>
      )}

      <input
        type={type}
        dir={dir ?? (ltr ? "ltr" : undefined)}
        aria-invalid={invalid || undefined}
        className={cn(
          fieldBaseClasses,
          fieldBorderClasses(invalid),
          startIcon ? "ps-9" : undefined,
          endSlot ? "pe-10" : undefined,
          ltr && "text-start",
          className,
        )}
        {...rest}
      />

      {endSlot && <div className="absolute end-2 flex items-center">{endSlot}</div>}
    </div>
  );
}

export type PasswordInputProps = Omit<InputProps, "type" | "endSlot">;

export function PasswordInput({ className, ...rest }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...rest}
      className={className}
      type={visible ? "text" : "password"}
      dir="ltr"
      endSlot={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          aria-pressed={visible}
          title={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
          className="flex size-8 items-center justify-center rounded-[var(--radius-control)] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      }
    />
  );
}

export interface TextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> {
  className?: string;
  invalid?: boolean;
}

export function Textarea({ className, invalid = false, rows = 4, ...rest }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(fieldBaseClasses, fieldBorderClasses(invalid), "resize-y", className)}
      {...rest}
    />
  );
}

export interface SearchInputProps extends Omit<InputProps, "startIcon" | "type"> {
  /** إظهار زر مسح عندما يحتوي الحقل نصاً */
  onClear?: () => void;
}

export function SearchInput({ className, onClear, value, ...rest }: SearchInputProps) {
  const hasValue = typeof value === "string" && value.length > 0;

  return (
    <Input
      {...rest}
      value={value}
      type="search"
      role="searchbox"
      className={cn("ps-9", className)}
      startIcon={<Search />}
      endSlot={
        hasValue && onClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label="مسح البحث"
            className="flex size-8 items-center justify-center rounded-[var(--radius-control)] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : undefined
      }
    />
  );
}

/** مُعرّف موحّد للحقول المرتبطة بـ label */
export function useFieldId(providedId?: string): string {
  const generated = useId();
  return providedId ?? generated;
}
