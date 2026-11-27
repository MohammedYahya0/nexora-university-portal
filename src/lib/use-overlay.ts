"use client";

import { useEffect, useRef } from "react";

export interface UseOverlayOptions {
  open: boolean;
  onClose: () => void;
  /** تعطيل الإغلاق بمفتاح Escape (مثلاً أثناء عملية جارية) */
  disableEscape?: boolean;
}

/**
 * سلوك مشترك لكل الطبقات العائمة (Modal، Drawer، ConfirmDialog):
 * - إغلاق بمفتاح Escape
 * - منع تمرير الصفحة خلف الطبقة
 * - نقل التركيز إلى الطبقة عند الفتح، وإعادته لمصدره عند الإغلاق
 *
 * ملاحظة: هذا حجز تركيز أساسي. الحل الكامل يتطلب مكتبة حجز تركيز؛
 * ما هنا يكفي لإمكانية استخدام لوحة المفاتيح دون إضافة تبعية.
 */
export function useOverlay({ open, onClose, disableEscape = false }: UseOverlayOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  // يُحدَّث بعد كل render حتى لا يُعاد تشغيل effect التركيز/التمرير عندما يمرّر
  // المستدعي دالة مضمّنة (onClose) تتغير هويتها في كل مرة. يُكتب داخل effect لأن
  // قاعدة React 19 تمنع كتابة الـref أثناء الرندر.
  const onCloseRef = useRef(onClose);
  const disableEscapeRef = useRef(disableEscape);
  useEffect(() => {
    onCloseRef.current = onClose;
    disableEscapeRef.current = disableEscape;
  });

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    const focusTarget = containerRef.current?.querySelector<HTMLElement>(
      "[data-autofocus], button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
    );
    focusTarget?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !disableEscapeRef.current) {
        event.stopPropagation();
        onCloseRef.current();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = overflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  return containerRef;
}
