import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * عميل Supabase **خادمي فقط** بمفتاح Service Role — المرحلة الخامسة (الخطوة E).
 *
 * لماذا هو موجود؟ جدول `notification_outbox` ممنوع على `authenticated` و`anon`
 * عمداً (ترحيل 023)، ومُرسِل Push يحتاج قراءته وتحديثه. هذا العميل يتجاوز RLS
 * **لهذا الغرض وحده**، ولا يُستخدم في أي مسار مستخدم عادي.
 *
 * قواعد حاكمة:
 * - لا يُستورد من أي مكوّن عميل أو Server Action متاحة للعميل.
 * - لا تُطبع أي قيمة من متغيرات البيئة، ولا يُعاد المفتاح من هذه الوحدة.
 * - إن غاب المفتاح يُعاد `null` بدل الانهيار، فيُبلَّغ عن «غير مُهيأة».
 */
export function createAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
