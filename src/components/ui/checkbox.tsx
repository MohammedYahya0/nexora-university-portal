"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "type"> {
  className?: string;
  /** نص الخيار بجانب المربع */
  label?: ReactNode;
  hint?: string;
  invalid?: boolean;
}

export function Checkbox({ className, label, hint, invalid = false, id, ...rest }: CheckboxProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <span className="relative mt-0.5 flex size-5 shrink-0 items-center justify-center">
        <input
          id={inputId}
          type="checkbox"
          aria-invalid={invalid || undefined}
          aria-describedby={hintId}
          className="peer size-5 cursor-pointer appearance-none rounded-[6px] border border-input bg-card transition-colors checked:border-accent checked:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60"
          {...rest}
        />
        <Check
          aria-hidden="true"
          className="pointer-events-none absolute size-3.5 text-accent-foreground opacity-0 peer-checked:opacity-100"
        />
      </span>

      {(label || hint) && (
        <span className="flex flex-col gap-0.5">
          {label && (
            <label htmlFor={inputId} className="cursor-pointer text-sm text-foreground">
              {label}
            </label>
          )}
          {hint && (
            <span id={hintId} className="text-xs text-muted-foreground">
              {hint}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
