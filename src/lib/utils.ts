/**
 * أدوات مساعدة عامة للمشروع.
 */

export type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[]
  | Record<string, boolean | null | undefined>;

/**
 * يدمج أصناف CSS مع تجاهل القيم الفارغة.
 * تنفيذ محلي بسيط بديل عن clsx لتفادي إضافة تبعية غير ضرورية.
 *
 * ملاحظة: لا يحل تعارضات Tailwind (مثل p-2 مع p-4). لتجنّب التعارض،
 * مرّر الأصناف المتغيرة عبر الحقول (props) في نهاية القائمة.
 */
export function cn(...inputs: ClassValue[]): string {
  const out: string[] = [];

  const walk = (value: ClassValue): void => {
    if (!value) return;

    if (typeof value === "string" || typeof value === "number") {
      out.push(String(value));
      return;
    }

    if (Array.isArray(value)) {
      for (const item of value) walk(item);
      return;
    }

    if (typeof value === "object") {
      for (const [key, enabled] of Object.entries(value)) {
        if (enabled) out.push(key);
      }
    }
  };

  walk(inputs);
  return out.join(" ");
}
