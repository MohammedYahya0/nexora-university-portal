"use client";

import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { fieldBaseClasses, fieldBorderClasses } from "./input";
import type { SelectOption } from "@/types";

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> {
  className?: string;
  invalid?: boolean;
  options: SelectOption[];
  /** نص يظهر كخيار أول غير قابل للاختيار */
  placeholder?: string;
}

export function Select({
  className,
  invalid = false,
  options,
  placeholder,
  ...rest
}: SelectProps) {
  return (
    <div className="relative flex items-center">
      <select
        aria-invalid={invalid || undefined}
        className={cn(
          fieldBaseClasses,
          fieldBorderClasses(invalid),
          "appearance-none pe-9",
          className,
        )}
        {...rest}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>

      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute end-3 size-4 text-muted-foreground"
      />
    </div>
  );
}
