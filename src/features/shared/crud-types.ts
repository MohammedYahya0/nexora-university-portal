/**
 * أنواع مشتركة لنماذج الإدارة (CRUD) — وحدة نقية بلا تبعيات واجهة.
 *
 * فُصلت عن `crud-manager.tsx` حتى يستطيع مدير البيانات المتصل بقاعدة
 * البيانات (`academic-manager.tsx`) إعادة استخدام نفس وصف الحقول دون
 * استيراد مكوّن عميل ثقيل.
 */

import type { SelectOption } from "@/types";

/**
 * وصف حقل في نموذج الإضافة/التعديل.
 * كل القيم تُعامل كنصوص داخل النموذج، ويحوّلها الخادم إلى النوع الأصلي.
 */
export interface CrudFieldSpec {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "select"
    | "number"
    | "time"
    | "date"
    | "datetime-local"
    | "checkbox-group";
  options?: SelectOption[];
  required?: boolean;
  /** إجبار الاتجاه من اليسار لليمين (بريد، رمز مقرر، وقت) */
  ltr?: boolean;
  hint?: string;
  placeholder?: string;
  /** يجعل الحقل يأخذ عرض الصف كاملاً في الشبكة */
  fullWidth?: boolean;
  /** تعطيل الحقل أثناء التعديل (مثل الحقول الأب غير القابلة للنقل) */
  disabled?: boolean;
}
