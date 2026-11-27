import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * عميل Supabase للمتصفح (Browser Client).
 *
 * ملاحظات أمنية:
 * - يستخدم فقط متغيرات البيئة العامة التي تبدأ بـ NEXT_PUBLIC_، وهي مخصصة
 *   للنشر العام بطبيعتها ولا تُعد أسراراً.
 * - لا يجوز استخدام Secret Key أو Service Role Key في هذا الملف مطلقاً.
 *
 * ملاحظة نطاق:
 * - هذه المرحلة (المرحلة صفر) تهيئ الاتصال فقط. لا توجد هنا أي عمليات
 *   مصادقة أو جلسات أو استعلامات على جداول.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * يتحقق من وجود إعدادات Supabase العامة دون كشف أي قيمة.
 * مفيد لتعطيل الميزات التي تعتمد على Supabase بشكل آمن بدل الانهيار.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabasePublishableKey);
}

/**
 * ينشئ عميل Supabase للمتصفح.
 *
 * @returns عميل Supabase، أو `null` إذا كانت متغيرات البيئة ناقصة.
 *          إعادة `null` مقصودة حتى لا ينهار التطبيق عند غياب الإعدادات.
 */
export function createClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabasePublishableKey) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[supabase] متغيرات البيئة العامة غير مهيأة. " +
          "انسخ .env.example إلى .env.local واملأ القيم من لوحة تحكم Supabase.",
      );
    }
    return null;
  }

  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
