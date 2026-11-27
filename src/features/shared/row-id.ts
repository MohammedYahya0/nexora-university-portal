let counter = 0;

/**
 * توليد معرّف محلي للصفوف المضافة داخل الصفحات التجريبية.
 * لا يُستخدم لأي غرض دائم؛ الهدف فقط تمييز الصفوف في حالة الواجهة.
 */
export function nextRowId(prefix: string): string {
  counter += 1;
  return `${prefix}-new-${counter}`;
}
