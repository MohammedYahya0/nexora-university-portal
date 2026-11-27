"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface SimulatedSubmit {
  /** صحيح أثناء محاكاة الإرسال */
  loading: boolean;
  /** صحيح بعد اكتمال المحاكاة */
  done: boolean;
  /** تشغيل المحاكاة؛ يستقبل دالة تُنفَّذ عند اكتمالها */
  run: (onFinish?: () => void) => void;
  /** إعادة الحالة إلى "غير منفَّذ" */
  reset: () => void;
}

/**
 * محاكاة إرسال نموذج محلياً.
 *
 * ⚠️ لا تُنفَّذ أي مصادقة حقيقية: لا طلب شبكة، ولا إنشاء حساب، ولا حفظ بيانات.
 * الهدف فقط إظهار حالات الواجهة (Loading ثم نتيجة) بوضوح.
 */
export function useSimulatedSubmit(delayMs = 900): SimulatedSubmit {
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  const run = useCallback(
    (onFinish?: () => void) => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      setLoading(true);
      setDone(false);

      timer.current = window.setTimeout(() => {
        setLoading(false);
        setDone(true);
        onFinish?.();
      }, delayMs);
    },
    [delayMs],
  );

  const reset = useCallback(() => setDone(false), []);

  return { loading, done, run, reset };
}
