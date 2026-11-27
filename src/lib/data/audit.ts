/**
 * طبقة قراءة سجل التدقيق — المرحلة الثالثة (المهمة G).
 *
 * ⚠️ للاستخدام على **الخادم فقط** (Server Components / Server Actions).
 * تعتمد على `@/lib/supabase/server` (يقرأ كوكيز الجلسة)، ولا يجوز استيرادها
 * في مكوّن عميل. يمكن استيراد **أنواع** النماذج من `@/types/audit` بأمان.
 *
 * المبدأ:
 * - القراءة عبر RPC آمنة (`read_audit_logs`) لأن سياسة `profiles_select` قد تمنع
 *   مدير الكلية/الجامعة من قراءة أسماء منفّذي العمليات؛ الدالة (SECURITY DEFINER)
 *   تُثري الصفوف وتفرض النطاق داخلياً (مدير النظام يرى الكل؛ غيره حسب جامعته).
 * - لا قراءة مباشرة للجدول من الواجهة؛ RPC هي المصدر الوحيد.
 */

import type { AuditLogResult, AuditLogView } from "@/types/audit";
import { getAcademicClient, type TypedClient } from "@/lib/data/academic";

/** الحد الأعلى الآمن الذي تسمح به دالة القراءة في القاعدة. */
export const AUDIT_LOG_MAX_LIMIT = 500;

/**
 * يقرأ سجل التدقيق (الأحدث أولاً) وفق صلاحيات المشاهد ونطاقه.
 * يعيد `{ status: "error" }` عند تعذّر الاتصال أو رفض الصلاحية.
 */
export async function loadAuditLogs(
  limit = 200,
  client?: TypedClient,
): Promise<AuditLogResult> {
  const db = client ?? (await getAcademicClient());
  if (!db) {
    return { status: "error", message: "خدمة البيانات غير مهيأة." };
  }

  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), AUDIT_LOG_MAX_LIMIT);

  const { data, error } = await db.rpc("read_audit_logs", { p_limit: safeLimit });
  if (error) {
    // النص الخام يبقى في سجل الخادم فقط، ولا يُعاد إلى واجهة المستخدم.
    console.error(
      `[audit] تعذّر قراءة سجل التدقيق (${error.code ?? "غير معروف"}): ${error.message}`,
    );
    return {
      status: "error",
      message:
        error.code === "42501"
          ? "لا تملك صلاحية قراءة سجل التدقيق."
          : "تعذّر قراءة سجل التدقيق. حاول مرة أخرى.",
    };
  }

  return { status: "ok", entries: (data ?? []).map(mapAuditRow) };
}

/** يحوّل صف RPC (snake_case) إلى نموذج عرض (camelCase). */
function mapAuditRow(row: {
  id: string;
  actor_name: string | null;
  actor_role_key: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  occurred_at: string;
  old_values: AuditLogView["oldValues"];
  new_values: AuditLogView["newValues"];
  university_id: string | null;
  university_name: string | null;
}): AuditLogView {
  return {
    id: row.id,
    actorName: row.actor_name,
    actorRoleKey: row.actor_role_key,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    occurredAt: row.occurred_at,
    oldValues: row.old_values,
    newValues: row.new_values,
    universityId: row.university_id,
    universityName: row.university_name,
  };
}
