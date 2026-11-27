"use client";

import { cloneElement, isValidElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface FormFieldProps {
  label: string;
  /** عنصر تحكم واحد (Input، Select، Textarea، Checkbox...) */
  children: ReactElement<Record<string, unknown>>;
  hint?: string;
  error?: string;
  required?: boolean;
  /** معرّف الحقل؛ يُولَّد تلقائياً عند غيابه */
  id?: string;
  className?: string;
  /** عنصر يُعرض بجانب العنوان (مثل رابط "نسيت كلمة المرور") */
  labelAction?: ReactNode;
}

/**
 * حقل نموذج موحّد: يربط العنوان بالحقل تلقائياً، ويربط التلميح ورسالة
 * الخطأ عبر aria-describedby، ويضيف aria-invalid عند وجود خطأ.
 */
export function FormField({
  label,
  children,
  hint,
  error,
  required = false,
  id,
  className,
  labelAction,
}: FormFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;

  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id: fieldId,
        "aria-describedby": describedBy,
        "aria-invalid": error ? true : undefined,
        invalid: error ? true : (children.props.invalid as boolean | undefined),
      })
    : children;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={fieldId} className="text-sm font-medium text-foreground">
          {label}
          {required && (
            <span className="text-danger" aria-hidden="true">
              {" "}
              *
            </span>
          )}
          {required && <span className="sr-only"> (مطلوب)</span>}
        </label>
        {labelAction}
      </div>

      {control}

      {hint && !error && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
