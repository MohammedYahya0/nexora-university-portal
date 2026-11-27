/**
 * أنواع العرض (View Models) لسجل التدقيق — المرحلة الثالثة (المهمة G).
 *
 * آمنة للعميل (لا تستورد أي وحدة خادم). تُبنى في طبقة البيانات `@/lib/data/audit`
 * من نتيجة RPC القراءة `read_audit_logs` (snake_case) إلى شكل camelCase.
 *
 * ملاحظة أمنية: لا يتضمّن النموذج أي أسرار؛ القيم القديمة/الجديدة (`oldValues`/
 * `newValues`) تُسجَّل من الإجراءات ولا تحتوي كلمات مرور أو رموز جلسات.
 */

import type { Json } from "@/types/database";

/** سجل عملية واحد بعد إثرائه باسم المنفّذ ودوره واسم الجامعة. */
export interface AuditLogView {
  id: string;
  /** اسم المنفّذ كما هو في `profiles` (قد يكون فارغاً إن حُذف الملف). */
  actorName: string | null;
  /** أعلى دور سارٍ للمنفّذ وقت العرض (أو `null`). */
  actorRoleKey: string | null;
  /** نوع الإجراء: `create` / `update` / `archive` أو إجراء مُسمّى مثل `student.create`. */
  action: string;
  /** نوع الكيان المتأثّر: `student` / `delegate_assignment` / `university` … */
  entityType: string;
  entityId: string | null;
  /** الطابع الزمني بتوقيت ISO. */
  occurredAt: string;
  oldValues: Json | null;
  newValues: Json | null;
  universityId: string | null;
  universityName: string | null;
}

/** نتيجة قراءة سجل التدقيق: إما صفوف، أو خطأ خدمة، أو `null` (بيئة غير مهيأة). */
export type AuditLogResult =
  | { status: "ok"; entries: AuditLogView[] }
  | { status: "error"; message: string };
